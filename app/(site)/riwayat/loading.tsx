import { Container } from "@/components/layout/Container";
import { ListSkeleton } from "@/components/ui";

export default function RiwayatLoading() {
  return (
    <Container className="py-10">
      <ListSkeleton count={3} />
    </Container>
  );
}
