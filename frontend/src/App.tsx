import React, { Suspense, useRef, useState } from 'react';
import axios from 'axios';
import { QRCodeSVG } from 'qrcode.react';
import { motion } from 'framer-motion';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera, Stars } from '@react-three/drei';
import './App.css';

interface Product {
  id: string;
  name: string;
  batch_number: string;
  seller_location: string;
  qr_data: string;
  created_at: string;
}

interface TrustScore {
  authentic_count: number;
  suspicious_count: number;
  fake_count: number;
  trust_percentage: number;
  average_rating: number;
}

const API_URL = 'http://localhost:5000/api';

// 3D Background Scene - OPTIMIZED
const BackgroundScene = () => {
  return (
    <Canvas className="background-canvas" style={{ position: 'fixed', top: 0, left: 0, zIndex: 0 }} dpr={[1, 1.5]} performance={{ min: 0.5 }}>
      <PerspectiveCamera position={[0, 0, 5]} />
      <Stars radius={100} depth={50} count={200} factor={4} saturation={0} fade speed={0.5} />
      <OrbitControls autoRotate autoRotateSpeed={0.2} enableZoom={false} enablePan={false} />
    </Canvas>
  );
};

// Optimized Animated Particles
const AnimatedParticles = () => {
  const particles = Array.from({ length: 25 }, (_, i) => ({
    id: i,
    left: Math.random() * 100,
    top: Math.random() * 100,
    delay: Math.random() * 0.5,
    size: Math.random() * 3 + 1.5,
  }));

  return (
    <div className="particles-container">
      {particles.map(p => (
        <motion.div
          key={p.id}
          className="particle"
          style={{
            left: `${p.left}%`,
            top: `${p.top}%`,
            width: `${p.size}px`,
            height: `${p.size}px`,
          }}
          animate={{
            y: [0, -25, 0],
            opacity: [0.3, 0.6, 0.3],
          }}
          transition={{
            duration: 5 + Math.random() * 2,
            delay: p.delay,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
        />
      ))}
    </div>
  );
};

// Network Visualization
const NetworkVisualization = () => {
  const nodes = Array.from({ length: 12 }, (_, i) => ({
    id: i,
    angle: (Math.PI * 2 * i) / 12,
    distance: 80,
  }));

  return (
    <div className="network-visualization">
      {nodes.map((node, idx) => (
        <motion.div
          key={node.id}
          className="network-node"
          animate={{
            x: Math.cos(node.angle) * node.distance,
            y: Math.sin(node.angle) * node.distance,
            scale: [1, 1.2, 1],
          }}
          transition={{
            duration: 2,
            delay: idx * 0.1,
            repeat: Infinity,
          }}
          style={{
            background: `hsl(${idx * 30}, 100%, 60%)`,
          }}
        />
      ))}
      <svg className="network-lines" width="200" height="200" viewBox="-100 -100 200 200">
        {nodes.map((node1, i) =>
          nodes.slice(i + 1).map((node2, j) => (
            <motion.line
              key={`${i}-${i + j + 1}`}
              x1={Math.cos(node1.angle) * node1.distance}
              y1={Math.sin(node1.angle) * node1.distance}
              x2={Math.cos(node2.angle) * node2.distance}
              y2={Math.sin(node2.angle) * node2.distance}
              stroke="rgba(255, 107, 157, 0.5)"
              strokeWidth="2"
              animate={{
                opacity: [0.3, 0.8, 0.3],
              }}
              transition={{
                duration: 2,
                repeat: Infinity,
              }}
            />
          ))
        )}
      </svg>
    </div>
  );
};

// Main App Component
export default function App() {
  const [page, setPage] = React.useState('home');
  const [products, setProducts] = React.useState<Product[]>([]);
  const [loading, setLoading] = React.useState(false);

  const [productName, setProductName] = React.useState('');
  const [batchNumber, setBatchNumber] = React.useState('');
  const [sellerLocation, setSellerLocation] = React.useState('');
  const [generatedQR, setGeneratedQR] = React.useState<Product | null>(null);

  const [qrInput, setQrInput] = React.useState('');
  const [scannedProduct, setScannedProduct] = React.useState<Product | null>(null);
  const [trustScore, setTrustScore] = React.useState<TrustScore | null>(null);
  const [verificationStatus, setVerificationStatus] = React.useState('');
  const [rating, setRating] = React.useState(5);

  // Barcode Scanner
  const [barcode, setBarcode] = React.useState('');
  const [barcodeProduct, setBarcodeProduct] = React.useState<any>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [scanning, setScanning] = React.useState(false);

  const handleGenerateQR = async () => {
    if (!productName || !batchNumber || !sellerLocation) {
      alert('Please fill all fields');
      return;
    }

    setLoading(true);
    try {
      const qrData = JSON.stringify({
        name: productName,
        batch: batchNumber,
        seller: sellerLocation,
        timestamp: new Date().toISOString()
      });

      const response = await axios.post(`${API_URL}/products`, {
        name: productName,
        batch_number: batchNumber,
        seller_location: sellerLocation,
        qr_data: qrData
      });

      setGeneratedQR(response.data.product);
      setProducts([...products, response.data.product]);
      setProductName('');
      setBatchNumber('');
      setSellerLocation('');
    } catch (error) {
      alert('Error generating QR');
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async () => {
    if (!qrInput) {
      alert('Please enter QR data');
      return;
    }

    setLoading(true);
    try {
      const response = await axios.post(`${API_URL}/products/scan`, {
        qr_data: qrInput
      });

      setScannedProduct(response.data.product);
      setTrustScore(response.data.trust_score);
    } catch (error) {
      alert('Product not found');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitVerification = async () => {
    if (!scannedProduct || !verificationStatus) {
      alert('Please select verification status');
      return;
    }

    setLoading(true);
    try {
      await axios.post(`${API_URL}/verifications`, {
        product_id: scannedProduct.id,
        user_id: 'user_' + Date.now(),
        verification_status: verificationStatus,
        rating: rating,
        location: 'Port Harcourt'
      });

      alert('Verification submitted!');
      setScannedProduct(null);
      setVerificationStatus('');
      setQrInput('');
    } catch (error) {
      alert('Error submitting verification');
    } finally {
      setLoading(false);
    }
  };

  // Start barcode scanning
  const startScanning = async () => {
    setScanning(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      alert('Cannot access camera');
      setScanning(false);
    }
  };

  // Stop scanning
  const stopScanning = () => {
    setScanning(false);
    if (videoRef.current && videoRef.current.srcObject) {
      const tracks = (videoRef.current.srcObject as MediaStream).getTracks();
      tracks.forEach(track => track.stop());
    }
  };

  // Handle barcode input
  const handleBarcodeInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    setBarcode(e.target.value);
  };

  const verifyBarcode = async () => {
    if (!barcode) {
      alert('Please enter barcode number');
      return;
    }

    setLoading(true);
    try {
      // Call your own backend
      const response = await axios.post('http://localhost:3001/verify', {
        barcode: barcode
      });

      if (response.data.success) {
        if (response.data.valid && response.data.product) {
          setBarcodeProduct({
            barcode: barcode,
            name: response.data.product.name || 'Unknown Product',
            manufacturer: response.data.product.manufacturer || 'Unknown',
            category: response.data.product.category || 'Not Specified',
            description: response.data.product.description || '',
            image: response.data.product.image || '',
            country: response.data.product.country || '',
            verified: true,
            message: response.data.message,
            source: response.data.source
          });
        } else {
          setBarcodeProduct({
            barcode: barcode,
            name: 'Product Not Found',
            manufacturer: 'Unknown',
            verified: false,
            message: response.data.message,
            source: response.data.source
          });
        }
      } else {
        alert('Verification failed: ' + response.data.message);
      }
    } catch (error) {
      alert('Error connecting to verification service. Make sure backend is running on localhost:3001');
      console.error('Barcode verification error:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="app">
      <Suspense fallback={null}>
        <BackgroundScene />
      </Suspense>
      <AnimatedParticles />

      {/* Header */}
      <motion.header
        className="header"
        initial={{ opacity: 0, y: -40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, delay: 0.2 }}
      >
        <motion.div
          className="header-content"
          animate={{
            boxShadow: [
              '0 0 20px rgba(255, 107, 157, 0.3)',
              '0 0 50px rgba(255, 107, 157, 0.6)',
              '0 0 20px rgba(255, 107, 157, 0.3)'
            ]
          }}
          transition={{ duration: 3, repeat: Infinity }}
        >
          <motion.h1
            className="header-title"
            animate={{
              textShadow: [
                '0 0 20px rgba(255, 255, 255, 0.8), 0 0 40px rgba(255, 107, 157, 0.6)',
                '0 0 40px rgba(255, 255, 255, 1), 0 0 80px rgba(255, 107, 157, 0.8)',
                '0 0 20px rgba(255, 255, 255, 0.8), 0 0 40px rgba(255, 107, 157, 0.6)'
              ]
            }}
            transition={{ duration: 3, repeat: Infinity }}
          >
            🔗 VerifyChain
          </motion.h1>
          <motion.p
            className="header-subtitle"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
          >
            Community-Powered Supply Chain Verification
          </motion.p>
        </motion.div>
      </motion.header>

      {/* Navigation */}
      <nav className="nav">
        {[
          { id: 'home', label: '🏠 Home' },
          { id: 'generate', label: '📝 Generate' },
          { id: 'barcode', label: '📷 Scan Barcode' },
          { id: 'verify', label: '✅ Verify' }
        ].map((item, idx) => (
          <motion.button
            key={item.id}
            onClick={() => setPage(item.id)}
            className={`nav-btn ${page === item.id ? 'active' : ''}`}
            whileHover={{ y: -6, scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            transition={{ delay: idx * 0.1, type: 'spring', stiffness: 200 }}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            {item.label}
          </motion.button>
        ))}
      </nav>

      {/* Main Content */}
      <main className="main">
        {page === 'home' && (
          <motion.div
            className="page"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6 }}
          >
            <div className="hero-section">
              <motion.div
                className="hero-card"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.3 }}
              >
                <h2 className="hero-title">How VerifyChain Works</h2>

                <div className="steps-grid">
                  {[
                    { num: '1', title: 'Scan', desc: 'Scan product barcode', color: '#FFD700' },
                    { num: '2', title: 'Verify', desc: 'Check authenticity', color: '#FF6B9D' },
                    { num: '3', title: 'Vote', desc: 'Community rates', color: '#00D9FF' },
                    { num: '4', title: 'Trust', desc: 'Build reputation', color: '#00FF88' }
                  ].map((step, idx) => (
                    <motion.div
                      key={idx}
                      className="step-card"
                      initial={{ opacity: 0, y: 30 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.4 + idx * 0.1 }}
                      whileHover={{ y: -12, scale: 1.05 }}
                    >
                      <motion.div
                        className="step-number"
                        animate={{ rotate: 360 }}
                        transition={{ duration: 20, repeat: Infinity, ease: 'linear' }}
                        style={{ background: `linear-gradient(135deg, ${step.color} 0%, ${step.color}80 100%)` }}
                      >
                        {step.num}
                      </motion.div>
                      <h3>{step.title}</h3>
                      <p>{step.desc}</p>
                    </motion.div>
                  ))}
                </div>
              </motion.div>

              <motion.div
                className="stats-section"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.8 }}
              >
                {[
                  { label: 'Products', value: products.length, icon: '📦' },
                  { label: 'Verifications', value: 100, icon: '✓' }
                ].map((stat, idx) => (
                  <motion.div
                    key={idx}
                    className="stat-widget"
                    whileHover={{ scale: 1.08 }}
                    initial={{ opacity: 0, x: -30 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.9 + idx * 0.1 }}
                  >
                    <div className="stat-icon">{stat.icon}</div>
                    <motion.div
                      className="stat-value"
                      animate={{ y: [0, -5, 0] }}
                      transition={{ duration: 2, repeat: Infinity }}
                    >
                      {stat.value}+
                    </motion.div>
                    <div className="stat-label">{stat.label}</div>
                  </motion.div>
                ))}
              </motion.div>
            </div>
          </motion.div>
        )}

        {page === 'generate' && (
          <motion.div
            className="page"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6 }}
          >
            <div className="form-card">
              <motion.h2
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="form-title"
              >
                📝 Generate QR Code
              </motion.h2>

              <div className="form-grid">
                {[
                  { label: 'Product Name', value: productName, setValue: setProductName, placeholder: 'Premium Fuel' },
                  { label: 'Batch Number', value: batchNumber, setValue: setBatchNumber, placeholder: 'BATCH-001' },
                  { label: 'Seller Location', value: sellerLocation, setValue: setSellerLocation, placeholder: 'GRA Port Harcourt' }
                ].map((field, idx) => (
                  <motion.div
                    key={idx}
                    className="form-group"
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.2 + idx * 0.1 }}
                  >
                    <label>{field.label}</label>
                    <motion.input
                      type="text"
                      placeholder={field.placeholder}
                      value={field.value}
                      onChange={(e) => field.setValue(e.target.value)}
                      whileFocus={{ scale: 1.02, boxShadow: '0 0 20px rgba(255, 107, 157, 0.4)' }}
                    />
                  </motion.div>
                ))}
              </div>

              <motion.button
                onClick={handleGenerateQR}
                disabled={loading}
                className="btn-generate"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
              >
                {loading ? 'Generating...' : 'Generate QR Code'}
              </motion.button>

              {generatedQR && (
                <motion.div
                  className="qr-showcase"
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                >
                  <motion.div
                    className="qr-frame"
                    animate={{ boxShadow: ['0 0 20px rgba(255, 107, 157, 0.3)', '0 0 40px rgba(255, 107, 157, 0.5)', '0 0 20px rgba(255, 107, 157, 0.3)'] }}
                    transition={{ duration: 2, repeat: Infinity }}
                  >
                    <QRCodeSVG value={generatedQR.qr_data} size={200} level="H" includeMargin={true} />
                  </motion.div>
                  <div className="qr-details">
                    <p><strong>Product:</strong> {generatedQR.name}</p>
                    <p><strong>Batch:</strong> {generatedQR.batch_number}</p>
                  </div>
                </motion.div>
              )}
            </div>
          </motion.div>
        )}

        {page === 'barcode' && (
          <motion.div
            className="page"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6 }}
          >
            <div className="form-card">
              <motion.h2
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="form-title"
              >
                📷 Scan Product Barcode
              </motion.h2>

              {scanning ? (
                <div className="camera-section">
                  <video ref={videoRef} autoPlay playsInline style={{ width: '100%', borderRadius: '12px', marginBottom: '1rem' }} />
                  <motion.button
                    onClick={stopScanning}
                    className="btn-verify"
                    whileHover={{ scale: 1.05 }}
                  >
                    Stop Scanning
                  </motion.button>
                </div>
              ) : (
                <div className="form-grid">
                  <motion.div
                    className="form-group"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                  >
                    <label>Barcode Number</label>
                    <motion.input
                      type="text"
                      placeholder="Enter barcode (e.g., 5449000297280)"
                      value={barcode}
                      onChange={handleBarcodeInput}
                      whileFocus={{ scale: 1.02 }}
                    />
                  </motion.div>
                </div>
              )}

              {!scanning && (
                <div style={{ display: 'flex', gap: '1rem', marginTop: '2rem' }}>
                  <motion.button
                    onClick={startScanning}
                    className="btn-generate"
                    whileHover={{ scale: 1.05 }}
                    style={{ flex: 1 }}
                  >
                    📷 Open Camera
                  </motion.button>
                  <motion.button
                    onClick={verifyBarcode}
                    disabled={loading || !barcode}
                    className="btn-verify"
                    whileHover={{ scale: 1.05 }}
                    style={{ flex: 1 }}
                  >
                    {loading ? 'Verifying...' : 'Verify Barcode'}
                  </motion.button>
                </div>
              )}

              {barcodeProduct && (
                <motion.div
                  className="qr-showcase"
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                >
                  <div style={{
                    background: barcodeProduct.verified ? 'rgba(0, 255, 136, 0.1)' : 'rgba(255, 107, 157, 0.1)',
                    border: '2px solid',
                    borderColor: barcodeProduct.verified ? '#00FF88' : '#FF6B9D',
                    borderRadius: '12px',
                    padding: '2rem',
                    textAlign: 'center'
                  }}>
                    <h3 style={{
                      color: barcodeProduct.verified ? '#00FF88' : '#FF6B9D',
                      marginBottom: '1rem',
                      fontSize: '1.5rem',
                      fontWeight: 'bold'
                    }}>
                      {barcodeProduct.verified ? '✅ VALID BARCODE' : '⚠️ INVALID BARCODE'}
                    </h3>

                    <p style={{
                      marginBottom: '1.5rem',
                      fontSize: '0.95rem',
                      color: '#ccc',
                      lineHeight: '1.6'
                    }}>
                      {barcodeProduct.message || 'Barcode verification complete'}
                    </p>

                    <div style={{
                      textAlign: 'left',
                      background: 'rgba(0, 217, 255, 0.1)',
                      padding: '1.5rem',
                      borderRadius: '8px',
                      marginBottom: '1rem',
                      border: '1px solid rgba(0, 217, 255, 0.3)'
                    }}>
                      <h4 style={{
                        color: '#00D9FF',
                        marginBottom: '1rem',
                        fontSize: '1.2rem'
                      }}>
                        📦 Product Details
                      </h4>

                      <div style={{ lineHeight: '2', color: '#fff' }}>
                        <p><strong style={{ color: '#00D9FF' }}>Barcode:</strong> {barcodeProduct.barcode}</p>
                        <p><strong style={{ color: '#00D9FF' }}>Product Name:</strong> {barcodeProduct.name}</p>
                        <p><strong style={{ color: '#00D9FF' }}>Manufacturer:</strong> {barcodeProduct.manufacturer}</p>
                        {barcodeProduct.category && (
                          <p><strong style={{ color: '#00D9FF' }}>Category:</strong> {barcodeProduct.category}</p>
                        )}
                        {barcodeProduct.country && (
                          <p><strong style={{ color: '#00D9FF' }}>Country:</strong> {barcodeProduct.country}</p>
                        )}
                        {barcodeProduct.source && (
                          <p><strong style={{ color: '#00D9FF' }}>Verified by:</strong> {barcodeProduct.source}</p>
                        )}
                        <p><strong style={{ color: '#00D9FF' }}>Status:</strong> {barcodeProduct.verified ? 'Verified ✓' : 'Unverified ⚠️'}</p>
                      </div>

                      {barcodeProduct.image && (
                        <div style={{ marginTop: '1rem', textAlign: 'center' }}>
                          <img 
                            src={barcodeProduct.image} 
                            alt={barcodeProduct.name}
                            onError={(e) => {
                              (e.target as HTMLImageElement).style.display = 'none';
                            }}
                            style={{ 
                              maxWidth: '200px',
                              maxHeight: '250px',
                              borderRadius: '8px',
                              border: '2px solid rgba(0, 217, 255, 0.3)',
                              objectFit: 'contain',
                              background: 'white',
                              padding: '10px'
                            }} 
                          />
                        </div>
                      )}

                      {barcodeProduct.description && (
                        <details style={{ marginTop: '1rem' }}>
                          <summary style={{ 
                            cursor: 'pointer', 
                            color: '#00D9FF',
                            fontWeight: 'bold'
                          }}>
                            📝 View Description
                          </summary>
                          <p style={{ 
                            marginTop: '0.5rem', 
                            fontSize: '0.85rem',
                            color: '#ccc',
                            lineHeight: '1.6'
                          }}>
                            {barcodeProduct.description}
                          </p>
                        </details>
                      )}
                    </div>

                    <motion.button
                      onClick={() => setBarcodeProduct(null)}
                      className="btn-verify"
                      whileHover={{ scale: 1.05 }}
                      style={{ marginTop: '1rem' }}
                    >
                      Clear Result
                    </motion.button>
                  </div>
                </motion.div>
              )}
            </div>
          </motion.div>
        )}

        {page === 'verify' && (
          <motion.div
            className="page"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6 }}
          >
            <div className="verify-card">
              <h2 className="form-title">✅ Verify Product</h2>

              <motion.textarea
                placeholder="Paste QR code data here"
                value={qrInput}
                onChange={(e) => setQrInput(e.target.value)}
                className="verify-input"
                whileFocus={{ scale: 1.02 }}
              />

              <motion.button
                onClick={handleVerify}
                disabled={loading}
                className="btn-verify"
                whileHover={{ scale: 1.05 }}
              >
                {loading ? 'Verifying...' : 'Verify Product'}
              </motion.button>

              {scannedProduct && trustScore && (
                <motion.div
                  className="result-panel"
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  <NetworkVisualization />

                  <div className="result-grid">
                    <motion.div className="result-card">
                      <h3>Product Details</h3>
                      <p>{scannedProduct.name}</p>
                      <p className="batch">{scannedProduct.batch_number}</p>
                    </motion.div>

                    <motion.div
                      className="trust-card"
                      animate={{ boxShadow: ['0 0 20px rgba(0, 217, 255, 0.3)', '0 0 50px rgba(0, 217, 255, 0.6)'] }}
                      transition={{ duration: 2, repeat: Infinity }}
                    >
                      <h3>Trust Score</h3>
                      <motion.div
                        className="trust-percentage"
                        animate={{ scale: [1, 1.1, 1] }}
                        transition={{ duration: 1 }}
                      >
                        {trustScore.trust_percentage}%
                      </motion.div>
                      <p>Authentic: {trustScore.authentic_count}</p>
                    </motion.div>
                  </div>

                  <div className="verification-buttons">
                    {[
                      { id: 'authentic', label: '✅ Authentic', color: '#00FF88' },
                      { id: 'suspicious', label: '⚠️ Suspicious', color: '#FFD700' },
                      { id: 'fake', label: '❌ Fake', color: '#FF6B9D' }
                    ].map((option) => (
                      <motion.button
                        key={option.id}
                        onClick={() => setVerificationStatus(option.id)}
                        className={`verify-option ${verificationStatus === option.id ? 'active' : ''}`}
                        style={{
                          borderColor: verificationStatus === option.id ? option.color : 'rgba(255, 107, 157, 0.2)',
                          background: verificationStatus === option.id ? `${option.color}30` : 'transparent'
                        }}
                        whileHover={{ scale: 1.05 }}
                      >
                        {option.label}
                      </motion.button>
                    ))}
                  </div>

                  <motion.button
                    onClick={handleSubmitVerification}
                    disabled={loading}
                    className="btn-submit"
                    whileHover={{ scale: 1.05 }}
                  >
                    {loading ? 'Submitting...' : 'Submit Verification'}
                  </motion.button>
                </motion.div>
              )}
            </div>
          </motion.div>
        )}
      </main>
    </div>
  );
}