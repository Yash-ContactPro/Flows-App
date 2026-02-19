import React, { useState } from 'react';
import Logo from '../assets/sinch-flows-logo.png';
import { useNavigate } from "react-router-dom";
import { useAuth } from '../context/AuthContext';

const Login = () => {
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const validateEmail = (value) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  };


  const handleLogin = async (e) => {
    e.preventDefault(); 

    if (!email || !password) {
      setError("Please enter email and password");
      return;
    }

    if (!validateEmail(email)) {
      setError("Please enter a valid email address.");
      return;
    }
    
    try {
      setError("");
     // 1. Await the login result
    const response = await login({ email, password });
    
    // 2. Safely extract user from response
    const user = response?.user;
    console.log(user)

    if (!user) {
      throw new Error("Login failed. No user data received.");
    }

    // 3. Handle Conditional Redirect
    if (user.mustChangePassword) {
      navigate("/update-password");
    } else {
      navigate("/");
    }
    } catch (err) {
      setError(err);
    }
  };

  return (
    <main className="content" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
      <div className="login-card">
        <div className="logo-section">
          <div className="logo-box">
            <img src={Logo} alt="Flows Logo" className="logo-image" />
          </div>
        </div>

        {/* ✅ FORM IS REQUIRED */}
        <form className="form-section" onSubmit={handleLogin}>
          <label>Email Address:</label>
          <input
            className="email-field"
            type="text"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email Address"
          />

          <label>Password:</label>
          <input
            className="password-field"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
          />

          {/* ✅ submit triggers Enter */}
          <button className="submit" type="submit">
            Login
          </button>

          {error && <p className="error">{error}</p>}
        </form>
      </div>
    </main>
  );
};

export default Login;
