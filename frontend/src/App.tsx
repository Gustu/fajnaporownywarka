import { Routes, Route } from 'react-router-dom';
import Home from './pages/Home';
import Report from './pages/Report';
import Compare from './pages/Compare';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/raport/:slug" element={<Report />} />
      <Route path="/porownaj/:slug1/:slug2" element={<Compare />} />
    </Routes>
  );
}
