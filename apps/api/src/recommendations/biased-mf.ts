/**
 * Biased Matrix Factorization, implemented from scratch (spec §13:
 * "ο οποίος θα υλοποιηθεί εκ του μηδενός").
 *
 * No machine-learning library, and deliberately no NestJS or TypeORM imports
 * either — this file is pure numerics, so it can be reasoned about, unit
 * tested, and explained independently of the web application around it.
 *
 * ── The model ────────────────────────────────────────────────────────
 *
 * Plain matrix factorization approximates the rating matrix R ≈ P·Qᵀ. That
 * forces every deviation from zero to be explained by the interaction term,
 * even when the real cause is simply that a user rates generously or that an
 * event is broadly popular. Biased MF pulls those two effects out separately:
 *
 *     r̂(u,i) = μ + b_u + b_i + p_u · q_i
 *
 *   μ    global mean rating — the best possible constant prediction
 *   b_u  user bias — how far this user's ratings sit from μ
 *   b_i  item bias — how far this event's ratings sit from μ
 *   p_u  latent taste vector of user u        (length = numFactors)
 *   q_i  latent attribute vector of event i   (length = numFactors)
 *
 * ── Learning ─────────────────────────────────────────────────────────
 *
 * We minimise regularised squared error over the OBSERVED entries only:
 *
 *     min Σ (r - r̂)² + λ(b_u² + b_i² + ‖p_u‖² + ‖q_i‖²)
 *
 * by stochastic gradient descent. For each observed rating, with e = r - r̂:
 *
 *     b_u ← b_u + γ(e - λ·b_u)
 *     b_i ← b_i + γ(e - λ·b_i)
 *     p_u ← p_u + γ(e·q_i - λ·p_u)
 *     q_i ← q_i + γ(e·p_u - λ·q_i)
 *
 * The λ terms shrink parameters toward zero, which matters enormously here:
 * an event with a single rating would otherwise get a bias fitted perfectly
 * to that one point.
 *
 * IMPORTANT: p_u must be read BEFORE q_i is updated, otherwise the q update
 * uses the already-moved p and the two updates are no longer simultaneous
 * gradient steps. See the comment at the update site.
 */

// Rating interface
export interface Rating {
  userIndex: number;
  itemIndex: number;
  value: number;
}

// Hyper parameter default options
export interface BiasedMfOptions {
  // Dimensionality
  numFactors: number;
  // SGD step size (γ)
  learningRate: number;
  // L2 regularisation strength (λ)
  regularization: number;
  // Number of passes over the training set
  epochs: number;
  // Seed for reproducible initialisation and shuffling
  seed: number;
  // Fraction of ratings held out in order to measure generalisation
  validationSplit: number;
  // Stop when validation RMSE has not improved for this many epochs
  earlyStoppingPatience: number;
  // Predictions are clamped to this range before scoring
  minRating: number;
  maxRating: number;
}

/**
 * Defaults chosen empirically against a synthetic matrix with known factors.
 *
 * Two of these are counter-intuitive and worth understanding:
 *
 *  - learningRate 0.015, not 0.005. SGD on this objective plateaus early:
 *    the biases converge quickly and validation RMSE flattens while the
 *    latent factors are still near their random initialisation. Too small a
 *    step never escapes that plateau.
 *
 *  - earlyStoppingPatience 30, not 5-10. Because of the same plateau, an
 *    aggressive patience stops during it and returns a bias-only model —
 *    measurably worse (20% better than baseline instead of 70%).
 */
// Default options chosen empirically
export const DEFAULT_MF_OPTIONS: BiasedMfOptions = {
  numFactors: 16,
  learningRate: 0.015,
  regularization: 0.02,
  epochs: 200,
  seed: 42,
  validationSplit: 0.1,
  earlyStoppingPatience: 30,
  minRating: 1,
  maxRating: 5,
};

// Metric for accuracy for each epoch
export interface EpochMetric {
  epoch: number;
  trainRmse: number;
  validationRmse: number | null;
}

// Interface of a recommendation model
export interface BiasedMfModel {
  globalMean: number;
  userBias: Float64Array;
  itemBias: Float64Array;
  userFactors: Float64Array;
  itemFactors: Float64Array;
  numFactors: number;
  numUsers: number;
  numItems: number;
  trainRmse: number;
  validationRmse: number | null;
  epochsRun: number;
  history: EpochMetric[];
}

// Function to create a fast seedable PRNG
function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return function next(): number {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Implementation of Fisher–Yates, using the seeded RNG so the shuffle can be reproduced
function shuffle<T>(items: T[], rng: () => number): void {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const temp = items[i];
    items[i] = items[j];
    items[j] = temp;
  }
}

// Function to train the model
export function trainBiasedMf(
  ratings: Rating[],
  numUsers: number,
  numItems: number,
  options: BiasedMfOptions = DEFAULT_MF_OPTIONS,
  onEpoch?: (metric: EpochMetric) => void,
): BiasedMfModel {
  if (ratings.length === 0) {
    throw new Error('Cannot train on an empty rating set');
  }

  const { numFactors, learningRate, regularization, minRating, maxRating } = options;
  const rng = createRng(options.seed);

  // Split the data and shuffle them
  const shuffled = ratings.slice();
  shuffle(shuffled, rng);

  const validationSize =
    options.validationSplit > 0 && shuffled.length >= 20
      ? Math.max(1, Math.floor(shuffled.length * options.validationSplit))
      : 0;
  const validationSet = shuffled.slice(0, validationSize);
  const trainSet = shuffled.slice(validationSize);

  // Initialisation of the model, where  μ is the mean of the training ratings only
  // We chose this because using all ratings would leak information from the validation set into the model
  let globalMean = 0;
  for (const rating of trainSet) globalMean += rating.value;
  globalMean /= trainSet.length;

  const userBias = new Float64Array(numUsers);
  const itemBias = new Float64Array(numItems);
  const userFactors = new Float64Array(numUsers * numFactors);
  const itemFactors = new Float64Array(numItems * numFactors);

  // Small random values, that are not 0, as identical factors would produce identical
  // gradients and the dimensions could never differentiate from one another
  const initScale = 0.1;
  for (let i = 0; i < userFactors.length; i += 1) {
    userFactors[i] = (rng() - 0.5) * initScale;
  }
  for (let i = 0; i < itemFactors.length; i += 1) {
    itemFactors[i] = (rng() - 0.5) * initScale;
  }

  const clamp = (value: number): number =>
    value < minRating ? minRating : value > maxRating ? maxRating : value;

  const predictRaw = (userIndex: number, itemIndex: number): number => {
    let dot = 0;
    const uOffset = userIndex * numFactors;
    const iOffset = itemIndex * numFactors;
    for (let f = 0; f < numFactors; f += 1) {
      dot += userFactors[uOffset + f] * itemFactors[iOffset + f];
    }
    return globalMean + userBias[userIndex] + itemBias[itemIndex] + dot;
  };

  const rmse = (set: Rating[]): number => {
    if (set.length === 0) return 0;
    let sum = 0;
    for (const rating of set) {
      const error = rating.value - clamp(predictRaw(rating.userIndex, rating.itemIndex));
      sum += error * error;
    }
    return Math.sqrt(sum / set.length);
  };

  // SGD
  const history: EpochMetric[] = [];
  const order = trainSet.slice();

  let bestValidation = Number.POSITIVE_INFINITY;
  let epochsSinceImprovement = 0;
  let bestSnapshot: {
    userBias: Float64Array;
    itemBias: Float64Array;
    userFactors: Float64Array;
    itemFactors: Float64Array;
  } | null = null;
  let epochsRun = 0;

  for (let epoch = 1; epoch <= options.epochs; epoch += 1) {
    // For each epoch we rehuffle, as a fixed traversal order lets SGD develop a
    // bias toward whatever it sees last
    shuffle(order, rng);

    for (const rating of order) {
      const { userIndex, itemIndex, value } = rating;
      const uOffset = userIndex * numFactors;
      const iOffset = itemIndex * numFactors;

      const error = value - predictRaw(userIndex, itemIndex);

      userBias[userIndex] += learningRate * (error - regularization * userBias[userIndex]);
      itemBias[itemIndex] += learningRate * (error - regularization * itemBias[itemIndex]);

      for (let f = 0; f < numFactors; f += 1) {
        const pUf = userFactors[uOffset + f];
        const qIf = itemFactors[iOffset + f];

        userFactors[uOffset + f] = pUf + learningRate * (error * qIf - regularization * pUf);
        itemFactors[iOffset + f] = qIf + learningRate * (error * pUf - regularization * qIf);
      }
    }

    epochsRun = epoch;
    const trainRmse = rmse(trainSet);
    const validationRmse = validationSet.length > 0 ? rmse(validationSet) : null;
    const metric: EpochMetric = { epoch, trainRmse, validationRmse };
    history.push(metric);
    onEpoch?.(metric);

    // Early stopping if needed
    if (validationRmse !== null && options.earlyStoppingPatience > 0) {
      if (validationRmse < bestValidation - 1e-6) {
        bestValidation = validationRmse;
        epochsSinceImprovement = 0;
        // We keep the best parameters, not the last ones
        bestSnapshot = {
          userBias: userBias.slice(),
          itemBias: itemBias.slice(),
          userFactors: userFactors.slice(),
          itemFactors: itemFactors.slice(),
        };
      } else {
        epochsSinceImprovement += 1;
        if (epochsSinceImprovement >= options.earlyStoppingPatience) break;
      }
    }
  }

  if (bestSnapshot) {
    userBias.set(bestSnapshot.userBias);
    itemBias.set(bestSnapshot.itemBias);
    userFactors.set(bestSnapshot.userFactors);
    itemFactors.set(bestSnapshot.itemFactors);
  }

  return {
    globalMean,
    userBias,
    itemBias,
    userFactors,
    itemFactors,
    numFactors,
    numUsers,
    numItems,
    trainRmse: rmse(trainSet),
    validationRmse: validationSet.length > 0 ? rmse(validationSet) : null,
    epochsRun,
    history,
  };
}

// Function that scores one (user, item) pair from stored parameters
export function predictRating(
  globalMean: number,
  userBias: number,
  itemBias: number,
  userFactors: number[],
  itemFactors: number[],
): number {
  let dot = 0;
  const length = Math.min(userFactors.length, itemFactors.length);
  for (let f = 0; f < length; f += 1) {
    dot += userFactors[f] * itemFactors[f];
  }
  return globalMean + userBias + itemBias + dot;
}