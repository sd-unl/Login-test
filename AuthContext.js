import { createContext, useState, useEffect } from 'react';
import axios from 'axios';

axios.defaults.withCredentials = true; // Crucial for cookies
const API_URL = 'https://your-backend-url.onrender.com/api';

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Automatic Login on Load
  useEffect(() => {
    axios.get(`${API_URL}/me`)
      .then(res => setUser(res.data))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  const login = async (email, password) => {
    const res = await axios.post(`${API_URL}/login`, { email, password });
    setUser(res.data);
  };

  const register = async (email, password) => {
    await axios.post(`${API_URL}/register`, { email, password });
  };

  return (
    <AuthContext.Provider value={{ user, login, register, loading }}>
      {!loading && children}
    </AuthContext.Provider>
  );
};
