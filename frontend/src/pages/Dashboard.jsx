import { useEffect, useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
const BACKEND_URL = `http://${window.location.hostname}:3000`;
export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const navigate = useNavigate();
  
  useEffect(() => {
    const fetchDashboardStats = async () => {
      try {
        const token = localStorage.getItem('token');
        
        // Token yoksa hiç bekleme, login'e at
        if (!token) {
          navigate('/');
          return;
        }

        const response = await axios.get(`${BACKEND_URL}/dashboard`, {
          headers: {
            Authorization: `Bearer ${token}`
          }
        });

        setStats(response.data);
      } catch (err) {
        console.error("Dashboard yüklenirken hata:", err);
        // Backend'den 403 (Yasak) hatası gelirse (Employee girişi)
        if (err.response && err.response.status === 403) {
          setError("Erişim Engellendi: Bu sayfayı görme yetkiniz yok.");
        } else {
          setError("Failed to load dashboard");
        }
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardStats();
  }, [navigate]);

  if (loading) return <p style={{ padding: '20px', fontSize: '18px' }}>Loading...</p>;
  if (error) return <p style={{ padding: '20px', color: 'red', fontSize: '18px', fontWeight: 'bold' }}>{error}</p>;
  if (!stats) return <p style={{ padding: '20px' }}>Veri bulunamadı.</p>;

  return (
    <div style={{ padding: '20px', fontFamily: 'sans-serif' }}>
      <Navbar />
      <h1 style={{ borderBottom: '2px solid #eee', paddingBottom: '10px' }}>Dashboard</h1>
      
      {/* İstatistik Kutuları */}
      <div style={{ display: 'flex', gap: '20px', marginTop: '20px', flexWrap: 'wrap' }}>
        
        <div style={boxStyle}>
          <h3 style={titleStyle}>Total Assets</h3>
          <p style={numberStyle}>{stats.totalAssets || 0}</p>
        </div>

        <div style={boxStyle}>
          <h3 style={titleStyle}>In Use</h3>
          <p style={numberStyle}>{stats.inUseCount || 0}</p>
        </div>

        <div style={boxStyle}>
          <h3 style={titleStyle}>In Storage</h3>
          <p style={numberStyle}>{stats.inStorageCount || 0}</p>
        </div>

        <div style={boxStyle}>
          <h3 style={titleStyle}>Faulty</h3>
          <p style={numberStyle}>{stats.faultyCount || 0}</p>
        </div>
        <div style={boxStyle}>
          <h3 style={titleStyle}>Maintenance</h3>
          <p style={numberStyle}>{stats.maintenanceCount || 0}</p>
        </div>

        <div style={boxStyle}>
          <h3 style={titleStyle}>Lost</h3>
          <p style={{...numberStyle, color: '#d32f2f'}}>{stats.lostCount || 0}</p>
        </div>

      </div>
    </div>
  );
}

// Basit CSS Stilleri (Kutu görünümü için)
const boxStyle = {
  border: '1px solid #ddd',
  borderRadius: '8px',
  padding: '20px',
  width: '150px',
  textAlign: 'center',
  backgroundColor: '#f9f9f9',
  boxShadow: '0 2px 4px rgba(0,0,0,0.05)'
};

const titleStyle = {
  margin: '0 0 10px 0',
  fontSize: '16px',
  color: '#555'
};

const numberStyle = {
  margin: '0',
  fontSize: '28px',
  fontWeight: 'bold',
  color: '#222'
};