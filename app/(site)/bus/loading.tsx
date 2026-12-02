import { Container } from "@/components/layout/Container";
import { ListSkeleton, Skeleton } from "@/components/ui";

export default function BusLoading() {
  return (
    <Container className="py-10">
      <Skeleton className="h-7 w-56" />
      <Skeleton className="mt-2 h-4 w-80" />
      <div className="mt-6 flex gap-2">
        <Skeleton className="h-10 w-44" />
        <Skeleton className="h-10 w-44" />
        <Skeleton className="h-10 w-44" />
      </div>
      <div className="mt-6">
        <ListSkeleton count={4} />
      </div>
    </Container>
  );
}
