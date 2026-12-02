import { Container } from "@/components/layout/Container";
import { Skeleton } from "@/components/ui";

export default function TourDetailLoading() {
  return (
    <Container className="py-8">
      <Skeleton className="h-4 w-44" />
      <div className="mt-4 grid gap-8 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Skeleton className="aspect-[16/9] w-full rounded-2xl" />
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-48 w-full rounded-2xl" />
          <Skeleton className="h-40 w-full rounded-2xl" />
        </div>
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    </Container>
  );
}
