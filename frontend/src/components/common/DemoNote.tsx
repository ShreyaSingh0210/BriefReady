export default function DemoNote({ gmail = false }: { gmail?: boolean }) {
  return (
    <aside className="demoNote">
      <strong>{gmail ? "Demo Gmail account for this plugin" : "Demo login"}</strong>
      <div>Email: briefready.contact@gmail.com</div>
      <div>Password: {gmail ? "Shreya@123" : "briefready123"}</div>
    </aside>
  );
}
