import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import Loading from './components/Loading.jsx';
import Home from './pages/Home.jsx';
import NotFound from './pages/NotFound.jsx';

// Every page except the home page is its own chunk, downloaded the first time it is opened.
const TrackPage = lazy(() => import('./pages/TrackPage.jsx'));
const FinalExam = lazy(() => import('./pages/FinalExam.jsx'));
const Review = lazy(() => import('./pages/Review.jsx'));
const MockInterview = lazy(() => import('./pages/MockInterview.jsx'));
const Challenges = lazy(() => import('./pages/Challenges.jsx'));
const Challenge = lazy(() => import('./pages/Challenge.jsx'));
const Plan = lazy(() => import('./pages/Plan.jsx'));
const Speak = lazy(() => import('./pages/Speak.jsx'));

const page = (Page) => (
  <Suspense
    fallback={
      <div className="mx-auto max-w-3xl px-4 pt-10 sm:px-6">
        <Loading />
      </div>
    }
  >
    <Page />
  </Suspense>
);

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="track/:trackId" element={page(TrackPage)} />
        <Route path="exam" element={page(FinalExam)} />
        <Route path="review" element={page(Review)} />
        <Route path="interview" element={page(MockInterview)} />
        <Route path="challenges" element={page(Challenges)} />
        <Route path="challenges/:id" element={page(Challenge)} />
        <Route path="plan" element={page(Plan)} />
        <Route path="speak" element={page(Speak)} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
