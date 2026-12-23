export function ErrorText({ message }: { message: string }) {
  return message ? <p className="error" role="alert">{message}</p> : null;
}
