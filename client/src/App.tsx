import ErrorBoundary from "./components/ErrorBoundary";
import Home from "./pages/Home";

/**
 * The invitation is a single full-screen page. It is served both at a domain
 * root (Manus) and under a project sub-path (GitHub Pages, /nadiainvite/), so it
 * deliberately does not depend on the URL path.
 */
function App() {
  return (
    <ErrorBoundary>
      <Home />
    </ErrorBoundary>
  );
}

export default App;
