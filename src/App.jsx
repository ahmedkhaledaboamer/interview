import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import FinalExam from './pages/FinalExam.jsx';
import Challenge from './pages/Challenge.jsx';
import Challenges from './pages/Challenges.jsx';
import Home from './pages/Home.jsx';
import MockInterview from './pages/MockInterview.jsx';
import NotFound from './pages/NotFound.jsx';
import Plan from './pages/Plan.jsx';
import Review from './pages/Review.jsx';
import Speak from './pages/Speak.jsx';
import TrackPage from './pages/TrackPage.jsx';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="track/:trackId" element={<TrackPage />} />
        <Route path="exam" element={<FinalExam />} />
        <Route path="review" element={<Review />} />
        <Route path="interview" element={<MockInterview />} />
        <Route path="challenges" element={<Challenges />} />
        <Route path="challenges/:id" element={<Challenge />} />
        <Route path="plan" element={<Plan />} />
        <Route path="speak" element={<Speak />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
