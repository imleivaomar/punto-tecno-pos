import express from 'express';
import cors from 'cors';
import authRoutes from './routes/auth.routes';
import branchesRoutes from './routes/branches.routes';
import usersRoutes from './routes/users.routes';
import categoriesRoutes from './routes/categories.routes';
import productsRoutes from './routes/products.routes';
import customersRoutes from './routes/customers.routes';
import salesRoutes from './routes/sales.routes';
import cashRoutes from './routes/cash.routes';
import reportsRoutes from './routes/reports.routes';
import backupRoutes from './routes/backup.routes';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';

const app = express();

app.use(cors());
app.use(express.json({ limit: '50mb' }));

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

app.use('/api/auth', authRoutes);
app.use('/api/branches', branchesRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/categories', categoriesRoutes);
app.use('/api/products', productsRoutes);
app.use('/api/customers', customersRoutes);
app.use('/api/sales', salesRoutes);
app.use('/api/cash', cashRoutes);
app.use('/api/reports', reportsRoutes);
app.use('/api/backup', backupRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
