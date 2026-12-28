import { LoginForm } from "@/components/actions";
import { Wordmark } from "@/components/ui";
export const metadata = { title: "Masuk ops", robots: { index: false } };
export default () => <main className="grid min-h-dvh place-items-center p-5"><div className="grid justify-items-center gap-6"><Wordmark /><LoginForm /></div></main>;
