import { useEffect, useState } from "react";
import { Link } from "wouter";
import { useCreateSupportCase } from "@workspace/api-client-react";
import { CustomerLayout, TopBar } from "@/components/layout";
import { AUTH, errorText, useMarketUser } from "@/lib/market";
import { SUPPORT_EMAIL } from "@/lib/support";

export default function DeleteAccountPage() {
  const { ready, userId } = useMarketUser();
  useEffect(() => {
    const oldTitle = document.title;
    document.title = "Request Account Deletion | Cook Next Door";
    return () => { document.title = oldTitle; };
  }, []);
  const emailLink = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("Cook Next Door account and data deletion request")}&body=${encodeURIComponent("Please delete my Cook Next Door account and associated personal data.\n\nRegistered email or phone number:\nCustomer / chef / both:\n\nPlease confirm ownership verification steps and any records that must be retained, including the reason and retention period.")}`;
  return (
    <CustomerLayout active="account" width="wide">
      <TopBar title="Delete account and data" backTo="/account" />
      <main className="mx-auto max-w-2xl px-5 py-8 pb-28 space-y-6">
        <header>
          <h1 className="text-3xl font-serif font-bold text-primary">Cook Next Door account deletion</h1>
          <p className="mt-3 text-muted-foreground">Customers and chefs can request deletion of their account and associated personal data here, without reinstalling the app.</p>
        </header>
        <section className="rounded-2xl border bg-card p-6 space-y-3">
          <h2 className="text-xl font-semibold">Request by email — no sign-in required</h2>
          <ol className="list-decimal pl-5 space-y-2 text-sm">
            <li>Email the support address below with the subject “Cook Next Door account and data deletion request”.</li>
            <li>Include your registered email or phone number and whether you are a customer, chef, or both. Never send a password, OTP, payment details or identity document in your initial request.</li>
            <li>Support will need to verify account ownership before acting. If you cannot access your registered contact method, explain this in the request.</li>
          </ol>
          <a href={emailLink} className="inline-block rounded-xl bg-primary text-primary-foreground px-5 py-3 font-semibold" data-testid="email-deletion-request">Email deletion request</a>
          <p className="text-sm break-all">Or email <a className="underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> using your preferred email service.</p>
          <p className="text-xs text-muted-foreground">Opening your email app does not send a request. Review the message and press Send.</p>
        </section>
        {ready && <SignedInRequest key={userId} />}
        <section className="rounded-2xl border bg-card p-6 space-y-3 text-sm">
          <h2 className="text-xl font-semibold">What your request covers</h2>
          <p>Your request covers your login account, profile/contact information, saved addresses and favourites, notification preferences, and personal information in your listings, uploaded photos, reviews and support records. Chef requests also cover the associated kitchen profile and menu content.</p>
          <p>Deleting an account is permanent once processed. It is not the same as signing out or uninstalling the app. This page submits a request for manual review; it does not immediately delete data or cancel an active order.</p>
          <h3 className="font-semibold">Records that may need to be retained</h3>
          <p>Some order, transaction, dispute, fraud-prevention or legally required records may need to be retained rather than deleted immediately. Support must identify any applicable exception, its reason and retention period when handling your request. No fixed retention period or automatic completion deadline is currently published here.</p>
          <p>Request a written confirmation of completion and details of any retained records. Do not assume your account has been deleted until you receive confirmation.</p>
        </section>
        <Link href="/support" className="inline-block underline text-primary">View your signed-in support requests</Link>
      </main>
    </CustomerLayout>
  );
}

function SignedInRequest() {
  const create = useCreateSupportCase({ request: AUTH });
  const [confirmed, setConfirmed] = useState(false);
  const [caseId, setCaseId] = useState<number | null>(null);
  const [error, setError] = useState("");
  return (
    <section className="rounded-2xl border bg-card p-6 space-y-3">
      <h2 className="text-xl font-semibold">Or submit from your signed-in account</h2>
      {caseId !== null ? <p role="status">Deletion request #{caseId} has been saved for support review. Your account has not been deleted. Follow replies in <Link className="underline" href="/support">Help and support</Link>.</p> :
        <form onSubmit={(event) => {
          event.preventDefault();
          if (!confirmed || create.isPending) return;
          setError("");
          create.mutate({ data: {
            subject: "Account and associated data deletion request",
            message: "I request deletion of my Cook Next Door account and associated personal data, including customer and chef records where applicable. Please verify ownership before action and confirm completion or any retained records, legal reason and retention period. I understand this request is for manual review and does not immediately delete data or cancel active orders.",
            orderId: null,
          } }, { onSuccess: (result) => setCaseId(result.id), onError: (err) => setError(errorText(err)) });
        }} className="space-y-4">
          <label className="flex items-start gap-3 text-sm"><input type="checkbox" required checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-1" />I want to request deletion of my account and associated data. I understand completed deletion is permanent.</label>
          {error && <p role="alert" className="text-destructive">{error}</p>}
          <button type="submit" disabled={!confirmed || create.isPending} className="rounded-xl bg-primary text-primary-foreground px-5 py-3 font-semibold disabled:opacity-50" data-testid="submit-deletion-request">{create.isPending ? "Submitting…" : "Request account deletion"}</button>
        </form>}
    </section>
  );
}
