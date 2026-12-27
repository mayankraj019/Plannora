export interface BookingLink {
  id: "hotels" | "flights" | "trains" | "bus";
  label: string;
  subtitle: string;
  url: string;
}

export interface TripBookingLinks {
  hotels: BookingLink;
  flights: BookingLink;
  trains: BookingLink;
  bus: BookingLink;
}

const INDIA_DESTINATION_PATTERN =
  /\b(india|mumbai|delhi|new delhi|bengaluru|bangalore|chennai|kolkata|hyderabad|pune|jaipur|goa|kochi|varanasi|agra|udaipur|manali|shimla|rishikesh|kerala|leh|ladakh|amritsar|ahmedabad|surat|lucknow)\b/i;

/** Build working external provider booking URLs tailored to the trip destination and currency. */
export function buildBookingLinks(
  destination: string,
  currencyCode?: string
): TripBookingLinks {
  const cleanDest = (destination || "").trim();
  const encodedDest = encodeURIComponent(cleanDest);
  const isIndia =
    currencyCode?.trim().toUpperCase() === "INR" ||
    INDIA_DESTINATION_PATTERN.test(cleanDest);

  return {
    hotels: {
      id: "hotels",
      label: "Book Hotels",
      subtitle: "Booking.com",
      url: cleanDest
        ? `https://www.booking.com/searchresults.html?ss=${encodedDest}`
        : "https://www.booking.com/",
    },
    flights: {
      id: "flights",
      label: "Flights",
      subtitle: "Google Flights · Live Search",
      url: cleanDest
        ? `https://www.google.com/travel/flights?q=${encodeURIComponent(`Flights to ${cleanDest}`)}`
        : "https://www.google.com/travel/flights",
    },
    trains: isIndia
      ? {
          id: "trains",
          label: "Trains",
          subtitle: "ConfirmTkt / IRCTC Rail",
          url: "https://www.confirmtkt.com/rbooking-d/",
        }
      : {
          id: "trains",
          label: "Trains",
          subtitle: "Trainline · Rail Search",
          url: "https://www.thetrainline.com/",
        },
    bus: isIndia
      ? {
          id: "bus",
          label: "Bus",
          subtitle: "AbhiBus · Intercity Bus",
          url: "https://www.abhibus.com/",
        }
      : {
          id: "bus",
          label: "Bus",
          subtitle: "FlixBus · Local & Intercity",
          url: "https://www.flixbus.com/",
        },
  };
}
