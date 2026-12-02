import { Container } from "@/components/layout/Container";
import { ListSkeleton, Skeleton } from "@/components/ui";

export default function HomeLoading() {
  return (
    <>
      <Container className="py-8">
        <Skeleton className="h-72 w-full rounded-3xl sm:h-96" />
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-40 w-full rounded-2xl" />
          ))}
        </div>
        <div className="mt-10">
          <Skeleton className="h-7 w-64" />
          <div className="mt-6">
            <ListSkeleton count={3} />
          </div>
        </div>
      </Container>
    </>
  );
}
