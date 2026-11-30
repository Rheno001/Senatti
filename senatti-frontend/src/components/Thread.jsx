export default function Thread({ className = '' }) {
  return (
    <span aria-hidden="true" className={`thread ${className}`.trim()}>
      <i></i><i></i><i></i><i></i><b></b>
    </span>
  );
}
