import { LegalPage } from "@/components/Legal";
import { getContent, termsVersion } from "@/lib/cms";
import { wantsDraft } from "@/lib/session";

export const generateMetadata = async () => ({ title: (await getContent()).legal.title });
export default async function Terms({ searchParams }: { searchParams: Promise<{ preview?: string }> }) {
  const draft = await wantsDraft(searchParams), c = await getContent(draft);
  return <LegalPage doc={c.legal} company={c.documents} version={termsVersion(c)} draft={draft ? "/ops/content/legal" : undefined} />;
}
