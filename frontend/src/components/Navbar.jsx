import { useNavigate, Link } from 'react-router-dom';

export default function Navbar() {
  const navigate = useNavigate();

  const handleLogout = () => {
    localStorage.removeItem('token');
    window.location.href = '/login';
  };

  return (
    <div style={{ 
      display: 'flex', 
      justifyContent: 'space-between', /* Öğeleri sağa ve sola yasla */
      alignItems: 'center', /* Dikeyde ortala */
      padding: '10px 20px', 
      backgroundColor: '#343a40', 
      marginBottom: '20px',
      borderRadius: '8px'
    }}>
      
      {/* SOL TARAF: Menü Linkleri */}
      <div>
        <Link to="/dashboard" style={{ marginRight: '15px', color: 'white', textDecoration: 'none', fontWeight: 'bold' }}>
          Dashboard
        </Link>
        <Link to="/assets" style={{ marginRight: '15px', color: 'white', textDecoration: 'none', fontWeight: 'bold' }}>
          Demirbaşlar
        </Link>
        <Link to="/user-assignments" style={{ color: '#ffc107', textDecoration: 'none', fontWeight: 'bold' }}>
          Kullanıcı Bazlı Zimmet
        </Link>
      </div>

      {/* SAĞ TARAF: Çıkış Butonu */}
      <button 
        onClick={handleLogout}
        style={{ 
          padding: '8px 16px', 
          backgroundColor: '#dc3545', 
          color: 'white', 
          border: 'none', 
          borderRadius: '4px', 
          cursor: 'pointer',
          fontWeight: 'bold'
        }}
      >
        Logout
      </button>

    </div>
  );
}