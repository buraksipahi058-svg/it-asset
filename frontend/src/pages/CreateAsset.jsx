import { useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
const BACKEND_URL = `http://${window.location.hostname}:3000`;
export default function CreateAsset() {
  const [formData, setFormData] = useState({
    name: '',
    brand: '',
    model: '',
    serialNumber: '',
    purchaseDate: '',
    status: 'In Storage',
    categoryId: '',
    locationId: ''
  });
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleFileChange = (e) => {
    // Sadece ilk seçilen dosyayı al (çoklu fotoğraf istemediğimiz için)
    setFile(e.target.files[0]);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    try {
      const token = localStorage.getItem('token');
      
      // Fotoğraf yükleyeceğimiz için form verilerini FormData içine koyuyoruz
      const data = new FormData();
      data.append('name', formData.name);
      data.append('brand', formData.brand);
      data.append('model', formData.model);
      data.append('serialNumber', formData.serialNumber);
      if (formData.purchaseDate) data.append('purchaseDate', formData.purchaseDate);
      data.append('status', formData.status);
      data.append('categoryId', formData.categoryId);
      data.append('locationId', formData.locationId);
      
      if (file) {
        data.append('mainPhoto', file);
      }

      await axios.post(`${BACKEND_URL}/assets`, data, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'multipart/form-data'
        }
      });

      // Başarılı olursa listeye geri dön
      navigate('/assets');
    } catch (err) {
      console.error("Ekleme hatası:", err);
      setError("Asset creation failed");
    }
  };

  return (
    <div style={{ padding: '20px', maxWidth: '500px', fontFamily: 'sans-serif' }}>
      <h2>Create Asset</h2>
      
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
        
        <div>
          <label>Name:</label><br />
          <input type="text" name="name" onChange={handleChange} required style={{ width: '100%', padding: '8px' }} />
        </div>

        <div>
          <label>Brand:</label><br />
          <input type="text" name="brand" onChange={handleChange} required style={{ width: '100%', padding: '8px' }} />
        </div>

        <div>
          <label>Model:</label><br />
          <input type="text" name="model" onChange={handleChange} required style={{ width: '100%', padding: '8px' }} />
        </div>

        <div>
          <label>Serial Number:</label><br />
          <input type="text" name="serialNumber" onChange={handleChange} required style={{ width: '100%', padding: '8px' }} />
        </div>

        <div>
          <label>Purchase Date:</label><br />
          <input type="date" name="purchaseDate" onChange={handleChange} style={{ width: '100%', padding: '8px' }} />
        </div>

        <div>
          <label>Status:</label><br />
          <select name="status" onChange={handleChange} value={formData.status} style={{ width: '100%', padding: '8px' }}>
            <option value="In Storage">In Storage</option>
            <option value="In Use">In Use</option>
            <option value="Faulty">Faulty</option>
          </select>
        </div>

        <div>
          <label>Category ID (Sayı giriniz):</label><br />
          <input type="number" name="categoryId" onChange={handleChange} required style={{ width: '100%', padding: '8px' }} />
        </div>

        <div>
          <label>Location ID (Sayı giriniz):</label><br />
          <input type="number" name="locationId" onChange={handleChange} required style={{ width: '100%', padding: '8px' }} />
        </div>

        <div>
          <label>Main Photo:</label><br />
          <input type="file" accept="image/*" onChange={handleFileChange} style={{ width: '100%' }} />
        </div>

        {error && <p style={{ color: 'red', margin: 0 }}>{error}</p>}

        <button type="submit" style={{ padding: '10px', backgroundColor: '#28a745', color: 'white', border: 'none', cursor: 'pointer' }}>
          Create Asset
        </button>

      </form>
    </div>
  );
}