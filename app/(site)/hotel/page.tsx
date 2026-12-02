import type { Metadata } from "next";
import { Suspense } from "react";
import { HotelListClient } from "@/components/hotel/HotelListClient";
import { getAllRooms, getHotels } from "@/lib/data/catalog";
import { SITE_NAME } from "@/lib/constants";

export const metadata: Metadata = {
  title: `Hotel | ${SITE_NAME}`,
};

export default async function HotelPage() {
  const [hotels, rooms] = await Promise.all([getHotels(), getAllRooms()]);

  const hotelsWithPrice = hotels.map((hotel) => {
    const hotelRooms = rooms.filter((room) => room.hotel_id === hotel.id);
    const startPrice = hotelRooms.length
      ? Math.min(...hotelRooms.map((room) => room.price_per_night))
      : null;
    return { ...hotel, startPrice };
  });

  return (
    <Suspense fallback={null}>
      <HotelListClient hotels={hotelsWithPrice} />
    </Suspense>
  );
}
