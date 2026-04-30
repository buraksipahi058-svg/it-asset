import { Navigate } from 'react-router-dom';

export default function ProtectedRoute({ children }) {
  const token = localStorage.getItem('token');
  
  // Eğer kullanıcının elinde bilet (token) yoksa, onu anında Login kapısına fırlat
  if (!token) {
    return <Navigate to="/login" replace />;
  }

  // Eğer token varsa, gitmek istediği sayfayı (children) göster
  return children;
}