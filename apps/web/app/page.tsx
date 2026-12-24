import Link from "next/link";

export default function Home() {
  return <section className="hero">
    <div><small>Litigation workspace · India</small>
      <h1>Every hearing starts with <em>the record.</em></h1>
      <p>Vakil Setu brings case files, evidence and hearing preparation together for advocates and their clients.</p>
      <Link className="button" href="/register">Create an account →</Link>
    </div>
    <aside><small>Our approach</small><h2>From intake to hearing</h2>
      <ol><li>Organise the case file</li><li>Trace facts to their source</li><li>Prepare the next hearing</li></ol>
      <p>V1 currently opens account onboarding. Case tools remain in the separate local workspace.</p>
    </aside>
  </section>;
}
