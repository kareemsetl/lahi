import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './api/queryClient';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Trends from './pages/Trends';
import Carriers from './pages/Carriers';
import CarrierDetail from './pages/CarrierDetail';
import Filings from './pages/Filings';
import Classifications from './pages/Classifications';
import Parishes from './pages/Parishes';
import Compare from './pages/Compare';
import About from './pages/About';
import MapDev from './pages/MapDev';

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Layout>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/trends" element={<Trends />} />
            <Route path="/carriers" element={<Carriers />} />
            <Route path="/carriers/:carrierId" element={<CarrierDetail />} />
            <Route path="/filings" element={<Filings />} />
            <Route path="/classifications" element={<Classifications />} />
            <Route path="/parishes" element={<Parishes />} />
            <Route path="/compare" element={<Compare />} />
            <Route path="/about" element={<About />} />
            <Route path="/map-dev" element={<MapDev />} />
          </Routes>
        </Layout>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
