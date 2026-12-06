// Full-screen preloader: the VaPicha logo icon (no text). Styles live in index.html so the
// same preloader shows before the app's JavaScript has loaded.
export default function AppPreloader() {
  return (
    <div className="vp-preloader" role="status" aria-label="Loading">
      <img className="vp-logo-light" src="/logo-icon-green.png" alt="" />
      <img className="vp-logo-dark" src="/logo-icon-white.png" alt="" />
    </div>
  )
}
