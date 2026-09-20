import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

// Function to return the user or undefined in case of no token, meaning it does not fail
// Needed for the pages that serve both visitors and logged-in users, where a ogged-in user 
// additionally gets their view recorded for the model
@Injectable()
export class OptionalJwtAuthGuard extends AuthGuard('jwt') {
  // We override handleRequest to not throw an error
  handleRequest<TUser>(_err: unknown, user: TUser): TUser | undefined {
    return user || undefined;
  }
}