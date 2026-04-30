import { BrowserRouter as Router, Routes, Route, Link } from 'react-router-dom';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import AssetsList from './pages/AssetsList';
import AssetDetail from './pages/AssetDetail';
import CreateAsset from './pages/CreateAsset';
import EditAsset from './pages/EditAsset';
import ProtectedRoute from './components/ProtectedRoute'; // <-- 1. GÜVENLİK 
import UserAssignmentsList from './pages/UserAssignmentsList';
import CreateUserAssignment from './pages/CreateUserAssignment';
import UserAssignmentDetail from './pages/UserAssignmentDetail';

function App() {
  return (
    <Router> <Routes>
        {/* HERKESİN GİREBİLECEĞİ AÇIK SAYFALAR */}
        <Route path="/" element={<Login />} /> 
        <Route path="/login" element={<Login />} />

        {/* MÜHÜRLÜ SAYFALAR (ProtectedRoute içine alınmış) */}
        <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
        <Route path="/assets" element={<ProtectedRoute><AssetsList /></ProtectedRoute>} />
        <Route path="/assets/new" element={<ProtectedRoute><CreateAsset /></ProtectedRoute>} />
        <Route path="/assets/:id/edit" element={<ProtectedRoute><EditAsset /></ProtectedRoute>} />
        <Route path="/assets/:id" element={<ProtectedRoute><AssetDetail /></ProtectedRoute>} />
        {/* YENİ KULLANICI BAZLI ZİMMET ROTALARI */}
        <Route path="/user-assignments" element={<ProtectedRoute><UserAssignmentsList /></ProtectedRoute>} />
        <Route path="/user-assignments/new" element={<ProtectedRoute><CreateUserAssignment /></ProtectedRoute>} />
        <Route path="/user-assignments/:id" element={<ProtectedRoute><UserAssignmentDetail /></ProtectedRoute>} />
        
        {/* 404 Sayfa Bulunamadı */}
        <Route path="*" element={<h2 style={{ padding: '20px', color: 'red' }}>404 - Sayfa Bulunamadı!</h2>} />
      </Routes>
    </Router>
  );
}

export default App;