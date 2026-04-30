import { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';

const BACKEND_URL = `http://${window.location.hostname}:3000`;

export default function CreateUserAssignment() {
  const [users, setUsers] = useState([]);
  const [documentNo, setDocumentNo] = useState('');
  const [userId, setUserId] = useState('');
  const [department, setDepartment] = useState('');
  const [deliveryDate, setDeliveryDate] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  // Component yüklendiğinde kullanıcı listesini çek (Dropdown için)
  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const token = localStorage.getItem('token');
        const response = await axios.get(`${BACKEND_URL}/users`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setUsers(response.data);
      } catch (err) {
        console.error('Kullanıcılar yüklenemedi:', err);
      }
    };
    fetchUsers();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    try {
      const token = localStorage.getItem('token');
      const response = await axios.post(`${BACKEND_URL}/user-assignments`, {
        documentNo,
        userId,
        department,
        deliveryDate,
        notes
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });

      // Kayıt başarılıysa oluşan belgenin detay (id) sayfasına yönlendir
      navigate(`/user-assignments/${response.data.id}`);
    } catch (err) {
      setError(err.response?.data?.error || 'Belge oluşturulamadı');
    }
  };

  return (
    <div style={{ padding: '20px', maxWidth: '600px' }}>
      <h1>Yeni Kullanıcı Bazlı Zimmet</h1>
      {error && <p style={{ color: 'red', marginBottom: '15px' }}>{error}</p>}

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
        <div>
          <label style={{ display: 'block', marginBottom: '5px' }}>Belge No (Zorunlu)</label>
          <input 
            type="text" 
            value={documentNo} 
            onChange={(e) => setDocumentNo(e.target.value)} 
            required 
            style={{ width: '100%', padding: '8px' }}
            placeholder="Örn: ZIM-2026-001"
          />
        </div>

        <div>
          <label style={{ display: 'block', marginBottom: '5px' }}>Personel (Zorunlu)</label>
          <select 
            value={userId} 
            onChange={(e) => setUserId(e.target.value)} 
            required 
            style={{ width: '100%', padding: '8px' }}
          >
            <option value="">-- Personel Seç --</option>
            {users.map(user => (
              <option key={user.id} value={user.id}>{user.name} ({user.email})</option>
            ))}
          </select>
        </div>

        <div>
          <label style={{ display: 'block', marginBottom: '5px' }}>Departman (Zorunlu)</label>
          <input 
            type="text" 
            value={department} 
            onChange={(e) => setDepartment(e.target.value)} 
            required 
            style={{ width: '100%', padding: '8px' }}
          />
        </div>

        <div>
          <label style={{ display: 'block', marginBottom: '5px' }}>Teslim Tarihi (Zorunlu)</label>
          <input 
            type="date" 
            value={deliveryDate} 
            onChange={(e) => setDeliveryDate(e.target.value)} 
            required 
            style={{ width: '100%', padding: '8px' }}
          />
        </div>

        <div>
          <label style={{ display: 'block', marginBottom: '5px' }}>Notlar (Opsiyonel)</label>
          <textarea 
            value={notes} 
            onChange={(e) => setNotes(e.target.value)} 
            style={{ width: '100%', padding: '8px', minHeight: '80px' }}
          />
        </div>

        <button type="submit" style={{ padding: '10px', backgroundColor: '#28a745', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>
          Belgeyi Oluştur ve Devam Et
        </button>
        <button type="button" onClick={() => navigate('/user-assignments')} style={{ padding: '10px', backgroundColor: '#6c757d', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>
          İptal / Geri Dön
        </button>
      </form>
    </div>
  );
}