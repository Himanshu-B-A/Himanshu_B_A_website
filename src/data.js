// All site content lives here, so updating the portfolio never needs a code change.
const BASE = import.meta.env.BASE_URL

export const asset = (p) => `${BASE}${p.replace(/^\//, '')}`

export const profile = {
  name: 'Himanshu B A',
  first: 'HIMANSHU',
  last: 'B A',
  role: 'Information Science Engineer',
  roles: ['Full-Stack Developer', 'AI / ML Engineer', 'Blockchain Builder', 'ERP Architect'],
  tagline:
    'I build intelligent systems, from satellite telemetry dashboards at ISRO to ERPs that run hospitals, colleges and labs in production.',
  location: 'Bangalore, India',
  email: 'himubullapur@gmail.com',
  phone: '+91 81234 50965',
  github: 'https://github.com/Himanshu-B-A',
  linkedin: 'https://linkedin.com/in/himanshu-ba-6a4a35304',
  resume: asset('Himanshu_B_A_Resume.pdf'),
}

export const stats = [
  { value: 3, suffix: '', label: 'Internships', sub: 'ISRO · Bluestock · RLogic' },
  { value: 3, suffix: '', label: 'Live ERP products', sub: 'running in production' },
  { value: 10, suffix: '', label: 'Projects shipped', sub: 'AI · Web · Blockchain' },
  { value: 91, suffix: '%', label: 'CNN accuracy', sub: '+8% vs NASA benchmark' },
]

export const journey = [
  {
    year: '2020',
    when: 'Nov 2020 – May 2023',
    title: 'Diploma, Computer Science',
    org: 'SJM Polytechnic',
    place: 'Chitradurga',
    kind: 'education',
    color: '#7c5cff',
    points: ['Graduated with a CGPA of 9.70', 'Foundations in programming, networks and databases', 'Built SJM Vidyapeta, a portal for 6 institutions'],
  },
  {
    year: '2023',
    when: 'Jun 2023 – Aug 2023',
    title: 'AI / ML Intern',
    org: 'RLogic Technologies',
    place: 'Chitradurga',
    kind: 'work',
    color: '#22d3a6',
    points: [
      'Yield-forecasting model for smart farming: R² 0.68 → 0.78 with gradient-boosted ensembles',
      'EDA on 20k+ sensor records, interactive Jupyter notebooks for agronomists',
    ],
  },
  {
    year: '2023',
    when: 'Nov 2023 – Present',
    title: 'B.E., Information Science & Engg.',
    org: 'Dayananda Sagar College of Engineering',
    place: 'Bangalore',
    kind: 'education',
    color: '#4de1ff',
    points: ['CGPA 8.71', 'Blockchain, AI/ML and full-stack development', 'Internships at ISRO, Bluestock Fintech and RLogic alongside studies'],
  },
  {
    year: '2024',
    when: 'Dec 2024 – Jan 2025',
    title: 'SDE Intern · Platform Development',
    org: 'Bluestock Fintech',
    place: 'Remote',
    kind: 'work',
    color: '#ffb547',
    points: [
      'Fixed 12 critical bugs in Node.js + React microservices, API latency −18%',
      'Redesigned client dashboard architecture, weekly active users +25%',
      'Jenkins CI/CD automation: release time 30 → 10 minutes',
    ],
  },
  {
    year: '2025',
    when: 'Feb 2025 – Mar 2025',
    title: 'Intern · NISAR Payload Monitoring',
    org: 'ISRO (Indian Space Research Organisation)',
    place: 'Bangalore',
    kind: 'work',
    color: '#ff4d9d',
    points: [
      'Real-time satellite telemetry dashboard: anomaly triage 5 → 3 min (−40%)',
      'Processed 500 MB+ of telemetry daily with Python and Pandas into mission health metrics',
      'CNN anomaly detector: 91% accuracy, 8% above NASA’s benchmark',
    ],
  },
  {
    year: '2026',
    when: 'Dec 2025 – Mar 2026',
    title: 'Patent · AI Reading Support for Dyslexia',
    org: 'Indian Patent Application',
    place: 'No. 202641027447 A · Published',
    kind: 'patent',
    color: '#a3e635',
    points: [
      'Published Indian patent application, March 2026',
      'Built an AI reading assistant with speech recognition and computer vision, piloted with 5–10 children',
    ],
  },
  {
    year: 'Now',
    when: 'Present',
    title: 'Building live ERP products',
    org: 'Indigo Data Services Pvt Ltd',
    place: 'Live in production',
    kind: 'work',
    color: '#4de1ff',
    points: ['MedicoERP, Dental Clinic OS and the JJMMC Microbiology portal, all live and used daily'],
  },
]

export const skillGroups = [
  { name: 'Languages', color: '#4de1ff', items: ['Python', 'JavaScript', 'TypeScript', 'Solidity', 'SQL', 'HTML', 'CSS'] },
  { name: 'Frameworks', color: '#7c5cff', items: ['React', 'Next.js', 'Node.js', 'Express', 'FastAPI', 'Tailwind CSS', 'Streamlit'] },
  { name: 'Databases', color: '#60a5fa', items: ['PostgreSQL', 'MySQL', 'PostgREST', 'JWT'] },
  { name: 'AI / Data', color: '#ff4d9d', items: ['TensorFlow', 'Keras', 'Scikit-learn', 'Pandas', 'NumPy', 'OpenCV', 'Matplotlib', 'CNNs', 'Speech Recognition'] },
  { name: 'DevOps', color: '#ffb547', items: ['Git', 'GitHub', 'Docker', 'Jenkins', 'Linux', 'Cloudflare', 'CI/CD'] },
  { name: 'Blockchain', color: '#22d3a6', items: ['Web3.js', 'Hardhat', 'IPFS', 'Ethereum', 'Smart Contracts'] },
]

// The three live products shown on 3D screens.
export const products = [
  {
    id: 'medicoerp',
    name: 'MedicoERP',
    kicker: 'Clinical & academic platform',
    headline: 'One platform for academics, clinicals and administration.',
    description:
      'A full ERP for medical colleges with separate UG and PG portals. It brings admissions, fees, attendance, examinations and clinical postings into one secure system.',
    features: ['Student & faculty records', 'Fees, attendance & exams', 'Clinical postings & internships', 'Finance & academic dashboards'],
    url: 'https://medicoerp.indigocomputers.in/',
    host: 'medicoerp.indigocomputers.in',
    image: asset('screens/medicoerp.webp'),
    color: '#22d3a6',
    color2: '#0f766e',
  },
  {
    id: 'dental',
    name: 'Dental Clinic OS',
    kicker: 'Bapuji Dental College · Orthodontics',
    headline: 'OP cases, appointments and clinical reports, in one place.',
    description:
      'A clinic operating system for the Department of Orthodontics at Bapuji Dental College. Staff manage outpatient cases, appointments and clinical reports behind secure, master-key-activated access.',
    features: ['OP case management', 'Appointment scheduling', 'Clinical reports', 'Secure staff access'],
    url: 'https://medicoerp.indigocomputers.in:8443/login?next=%2F',
    host: 'medicoerp.indigocomputers.in:8443',
    image: asset('screens/dental.webp'),
    color: '#2dd4bf',
    color2: '#0e7490',
  },
  {
    id: 'microbiology',
    name: 'Microbiology Portal',
    kicker: 'JJM Medical College · Davangere',
    headline: 'Digitised requisitions, culture findings and antibiograms.',
    description:
      'The department portal for Microbiology at J.J.M. Medical College. It covers the lab workflow from sample intake through culture & sensitivity matrices to doctor sign-off.',
    features: ['Sample requisitions', 'Culture & sensitivity (S/R/MS)', 'Doctor verification & signature lock', 'Antibiograms'],
    url: 'https://microbiology.indigocomputers.in:2053/login',
    host: 'microbiology.indigocomputers.in:2053',
    image: asset('screens/microbiology.webp'),
    color: '#60a5fa',
    color2: '#1d4ed8',
  },
]

export const projects = [
  {
    title: 'Dyslexia Reading Assistant',
    category: 'AI / ML',
    when: 'Dec 2025 – Feb 2026',
    image: asset('projects/reading-assistant.jpg'),
    summary: 'AI reading assistant for children with dyslexia, built on speech recognition and computer vision. Its patent application is published.',
    points: [
      'Piloted with 5–10 children',
      'Word-by-word highlighting and pronunciation correction',
      'Parent dashboard for progress tracking',
      'Published Indian patent application No. 202641027447 A',
    ],
    tech: ['React', 'FastAPI', 'PostgreSQL', 'OpenCV', 'Whisper'],
    color: '#facc15',
  },
  {
    title: 'Trust in Transparency',
    category: 'Blockchain',
    when: 'Mar 2024 – Present',
    image: asset('projects/blockchain.jpg'),
    summary: 'Blockchain evidence-integrity system on Ethereum smart contracts and IPFS.',
    points: [
      'Smart contracts that notarise legal and media evidence at under 0.50 gas cost per item',
      'Merkle-tree batching cut transaction fees by 35% while keeping records immutable',
    ],
    tech: ['Solidity', 'IPFS', 'Web3.js'],
    source: 'https://github.com/Himanshu-B-A/BlockChain-Evidence-Management',
    color: '#22d3a6',
  },
  {
    title: 'CNN Anomaly Detection System',
    category: 'AI / ML',
    when: 'ISRO · 2025',
    image: asset('projects/cnn-anomaly.jpg'),
    summary: 'AI model built at ISRO that detects anomalies in large-scale satellite telemetry.',
    points: ['91% detection accuracy', '8% higher accuracy than NASA’s benchmark', 'Trained on a large-scale telemetry dataset'],
    tech: ['Python', 'CNN', 'Pandas', 'NumPy'],
    color: '#fb7185',
  },
  {
    title: 'NISAR Telemetry Dashboard',
    category: 'AI / ML',
    when: 'ISRO · 2025',
    image: asset('projects/nisar.jpg'),
    summary: 'Real-time satellite telemetry dashboard with CNN-based anomaly detection.',
    points: ['Anomaly triage time down 40%', 'CNN eclipse-phase anomaly detector, 91% accuracy'],
    tech: ['Python', 'TensorFlow', 'Pandas', 'Matplotlib'],
    source: 'https://github.com/Himanshu-B-A/HartDisease-Prediction-Using-CNN',
    color: '#ff4d9d',
  },
  {
    title: 'Stock Price Prediction',
    category: 'AI / ML',
    when: 'May 2023 – Jul 2023',
    image: asset('projects/stock.jpg'),
    summary: 'Streamlit app that forecasts next-day stock prices and reads the news.',
    points: ['Mean absolute error below 2.1%', 'NewsAPI sentiment analysis raised the F1 score by 8%'],
    tech: ['Python', 'Streamlit', 'Scikit-learn', 'NewsAPI'],
    source: 'https://github.com/Himanshu-B-A/StockPricePrediction',
    color: '#4de1ff',
  },
  {
    title: 'SJM Vidyapeta',
    category: 'Web',
    when: 'Jan 2023 – Mar 2023',
    image: asset('projects/sjm.jpg'),
    summary: 'Unified institutional portal for 6 institutions.',
    points: ['1.5k monthly users in the first quarter', 'Secure forms and REST APIs on Express / Node'],
    tech: ['HTML', 'CSS', 'JavaScript', 'Node.js'],
    source: 'https://github.com/Himanshu-B-A',
    live: 'https://sjmit.ac.in/?page_id=4123',
    color: '#ffb547',
  },
  {
    title: 'Smart Farming Yield Forecast',
    category: 'AI / ML',
    when: 'RLogic · 2023',
    image: asset('projects/farming.jpg'),
    summary: 'Gradient-boosted ensemble that predicts crop yield, with interactive visuals.',
    points: ['R² improved from 0.68 to 0.78', 'EDA across 20k+ sensor records'],
    tech: ['Python', 'Scikit-learn', 'Jupyter', 'Pandas'],
    source: 'https://github.com/Himanshu-B-A',
    color: '#a3e635',
  },
  {
    title: 'Helmet Detection System',
    category: 'AI / ML',
    when: 'Computer vision',
    image: asset('projects/helmet.jpg'),
    summary: 'Real-time helmet detection for road-safety compliance monitoring.',
    points: ['Live video inference with OpenCV', 'Deep-learning classifier for riders with and without helmets'],
    tech: ['Python', 'TensorFlow', 'OpenCV'],
    source: 'https://github.com/Himanshu-B-A/Helmetdetection-AI-AND-ML-',
    color: '#7c5cff',
  },
  {
    title: 'Emotion-Based Music',
    category: 'AI / ML',
    when: 'Deep learning',
    image: asset('projects/emotion.jpg'),
    summary: 'Recommends music by reading your facial expression.',
    points: ['Facial-expression recognition with a CNN', 'Maps the detected mood to a playlist'],
    tech: ['Python', 'Keras', 'OpenCV'],
    source: 'https://github.com/Himanshu-B-A/Face_Expression_Based_Music_Recommendation_System',
    color: '#f472b6',
  },
]

export const testimonials = [
  {
    quote:
      'Himanshu delivered an exceptional telemetry dashboard that significantly reduced our anomaly triage time. His expertise in Python and machine learning is truly impressive.',
    name: 'Mr. Bijoy Kumar Dai',
    role: 'Sci/Eng-SF, SPOA / ISTRAC / ISRO',
  },
  {
    quote:
      'Working with Himanshu was a game-changer for our fintech platform. He fixed critical bugs and redesigned our dashboard architecture, resulting in significant improvements in user engagement.',
    name: 'Ganesh Karale',
    role: 'Founder & CEO, Bluestock Fintech',
  },
  {
    quote:
      "Himanshu's yield forecasting model significantly improved our agricultural predictions. His data analysis skills and ability to create interactive visualizations made complex information accessible to our team.",
    name: 'G C Rakesh',
    role: 'Lead Agronomist, RLogic Technologies',
  },
]

// Chapters drive the camera, the HUD and the nav. Order = scroll order.
export const chapters = [
  { id: 'home', label: 'Origin', nav: 'Home' },
  { id: 'about', label: 'The Mind', nav: 'About' },
  { id: 'journey', label: 'The Journey', nav: 'Journey' },
  { id: 'skills', label: 'The Arsenal', nav: 'Skills' },
  { id: 'live', label: 'Live in Production', nav: 'Live' },
  { id: 'projects', label: 'The Archive', nav: 'Projects' },
  { id: 'voices', label: 'Voices', nav: 'Voices' },
  { id: 'contact', label: 'The Next Scene', nav: 'Contact' },
]
