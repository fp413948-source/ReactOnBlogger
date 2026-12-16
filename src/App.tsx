/**
 * Root application component.
 *
 * Layout structure (outside-in):
 * - ErrorBoundary catches any rendering errors in the tree and shows a fallback.
 * - BrowserRouter provides client-side routing via react-router-dom.
 * - CollapsibleHeader wraps the NavBar so it auto-hides on scroll-down.
 * - Routes maps URL paths to page components:
 *   • "/" → PostsContainer using the default (internal) source.
 *   • "/post/:postId" → PostDetailPage session-first article view.
 *   • "/labels" → compact LabelsSearchPage + inline label feed.
 *   • "/source/:sourceType" → PostsContainer with a dynamic source
 *     (e.g., "external" triggers the Apps Script proxy).
 *
 * Visual shell uses ink-noir tokens from index.css (`.app-shell`).
 */
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { PostsContainer } from './components/PostsContainer';
import { PostDetailPage } from './components/PostDetailPage';
import { LabelsSearchPage } from './components/LabelsSearchPage';
import { CollapsibleHeader } from './components/CollapsibleHeader';
import { NavBar } from './components/NavBar';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ScrollToTop } from './components/ScrollToTop';

function App() {
    return (
        <ErrorBoundary>
            <BrowserRouter>
                <ScrollToTop />
                <div className="app-shell">
                    <div className="app-shell__inner">
                        <CollapsibleHeader>
                            <NavBar />
                        </CollapsibleHeader>
                        <Routes>
                            <Route path="/" element={<PostsContainer />} />
                            <Route path="/post/:postId" element={<PostDetailPage />} />
                            <Route path="/labels" element={<LabelsSearchPage />} />
                            <Route path="/source/:sourceType" element={<PostsContainer />} />
                        </Routes>
                    </div>
                </div>
            </BrowserRouter>
        </ErrorBoundary>
    );
}

export default App;
