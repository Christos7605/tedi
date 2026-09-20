export interface GeoLocationJson {
  Latitude: string;
  Longitude: string;
}

export interface TicketTypeJson {
  TicketTypeID: string;
  Name: string;
  Price: string;
  Quantity: string;
  Available: string;
}

export interface BookingJson {
  BookingID: string;
  Attendee: { UserID: string };
  Time: string;
  TicketTypeRef: string;
  NumberOfTickets: string;
  TotalCost: string;
  BookingStatus: string;
}

export interface EventJson {
  EventID: string;
  Title: string;
  Category: string[];
  EventType: string;
  Venue: string;
  Address: string;
  City: string;
  Country: string;
  GeoLocation?: GeoLocationJson;
  StartDateTime: string;
  EndDateTime: string;
  Capacity: string;
  TicketTypes: { TicketType: TicketTypeJson[] };
  Bookings: { Booking: BookingJson[] };
  Organizer: { UserID: string };
  Status: string;
  Description: string;
  Media?: { Photo: string[] };
}

export interface EventsExportJson {
  Events: { Event: EventJson[] };
}