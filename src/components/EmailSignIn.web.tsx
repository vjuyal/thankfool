// Keep the email flow and inputs out of Metro's web module graph.
export function EmailSignIn(_props: { onClose: () => void }) {
  return null;
}
