require('dotenv').config();
const express = require('express');
const cors = require('cors');
const auth = require('./middleware/auth');


const app = express();

// Middleware
app.use(express.json());

app.use(cors({
  origin: 'https://your-app.vercel.app'
}))

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/patients', auth, require('./routes/patients'));
app.use('/api/orders', auth, require('./routes/orders'));
app.use('/api/queues', auth, require('./routes/queues'));
app.use('/api/payments', auth, require('./routes/payments'));
app.use('/api/results', auth, require('./routes/results'));
app.use('/api/tests', auth, require('./routes/tests'));
app.use('/api/categories', auth, require('./routes/categories'));
app.use('/api/admin', auth, require('./routes/admin'));

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
