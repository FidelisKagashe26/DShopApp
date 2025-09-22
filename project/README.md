# POS Business Manager

A complete Point of Sale and Business Management desktop application built with TypeScript, React, and Electron.

## Features

### Point of Sale System
- ✅ Product search (name, SKU, barcode)
- ✅ Shopping cart management
- ✅ Real-time stock checking
- ✅ Multiple payment methods (cash, card, credit)
- ✅ Receipt generation and printing
- ✅ Draft sale functionality
- ✅ Customer selection
- ✅ Tax calculations

### Customer & Receivables Management
- ✅ Customer profiles with contact information
- ✅ Credit limits and payment terms
- ✅ Payment recording and tracking
- ✅ Customer balance and aging analysis
- ✅ Customer statements generation

### Inventory Management
- ✅ Product catalog with categories
- ✅ Stock level monitoring
- ✅ Low-stock alerts
- ✅ Stock adjustments and transfers
- ✅ Product cost history
- ✅ Barcode support
- ✅ CSV import/export

### Reporting System
- ✅ Sales reports (daily, weekly, monthly, yearly)
- ✅ Profit & Loss statements
- ✅ Customer statements
- ✅ Inventory reports
- ✅ Tax summaries
- ✅ PDF/CSV export capabilities
- ✅ Custom date ranges

### Dashboard & Analytics
- ✅ KPI overview (sales, profit, customers)
- ✅ Sales trend charts
- ✅ Top products and categories
- ✅ Low stock alerts
- ✅ Outstanding receivables summary

### User Experience
- ✅ Modern, responsive UI with dark/light theme
- ✅ Keyboard shortcuts (F1-F12 for common actions)
- ✅ Search-as-you-type functionality
- ✅ Role-based access control (admin/cashier)
- ✅ Offline-first architecture

### Security & Data Management
- ✅ User authentication with password recovery
- ✅ Automatic database backups
- ✅ Data encryption and security
- ✅ Audit logging for changes
- ✅ Recovery codes and manufacturer override

## Technology Stack

### Frontend
- **React 18** - Modern UI library
- **TypeScript** - Type-safe development
- **Tailwind CSS** - Utility-first styling
- **Lucide React** - Beautiful icons
- **React Router** - Client-side routing
- **Recharts** - Data visualization

### Backend
- **Electron** - Cross-platform desktop app
- **SQLite** - Embedded database
- **Better SQLite3** - High-performance SQLite driver
- **Node.js** - Runtime environment

### Development Tools
- **Vite** - Fast build tool
- **ESLint** - Code linting
- **TypeScript** - Static type checking
- **Electron Builder** - Application packaging

## Installation & Setup

### Prerequisites
- Node.js (v18 or higher)
- npm or yarn

### Development Setup

1. **Clone the repository**
   ```bash
   git clone https://github.com/your-repo/pos-business-app.git
   cd pos-business-app
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Initialize database**
   ```bash
   npm run migrate
   npm run seed
   ```

4. **Start development server**
   ```bash
   npm run dev
   ```

### Default Login Credentials

- **Username:** `admin`
- **Password:** `admin`
- **Recovery Code:** `RECOVER2024POS`
- **Manufacturer Code:** `MANU2024POS!`

### Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run package` - Create distributable packages
- `npm run package:win` - Build Windows installer
- `npm run package:mac` - Build macOS app
- `npm run package:linux` - Build Linux AppImage
- `npm run migrate` - Run database migrations
- `npm run seed` - Populate database with test data
- `npm run test` - Run test suite
- `npm run lint` - Run ESLint

## Project Structure

```
pos-business-app/
├── src/
│   ├── main/                 # Electron main process
│   │   ├── database/         # Database schema and service
│   │   ├── services/         # Business logic services
│   │   ├── ipc/              # IPC handlers
│   │   └── main.ts           # Main entry point
│   ├── renderer/             # React frontend
│   │   ├── components/       # Reusable UI components
│   │   ├── pages/            # Page components
│   │   ├── contexts/         # React contexts
│   │   ├── hooks/            # Custom hooks
│   │   └── main.tsx          # Renderer entry point
│   └── shared/               # Shared types and utilities
│       └── types/            # TypeScript definitions
├── dist/                     # Built files
├── release/                  # Packaged applications
└── docs/                     # Documentation
```

## Database Schema

### Core Tables
- `users` - User accounts and authentication
- `shop_profile` - Store information and settings
- `customers` - Customer information and contacts
- `suppliers` - Supplier information
- `products` - Product catalog with pricing and stock
- `categories` - Product categorization

### Transactional Tables
- `sales` - Sales transactions
- `sale_items` - Individual sale line items
- `invoices` - Customer invoices
- `payments` - Payment records
- `stock_transactions` - Inventory movements
- `purchase_orders` - Supplier orders

### System Tables
- `settings` - Application configuration
- `audit_log` - Change tracking and audit trail

## Keyboard Shortcuts

- **F1** - New Sale (POS)
- **F2** - Search Products
- **F3** - Customers
- **F4** - Inventory
- **F5** - Process Payment
- **F9** - Reports
- **F12** - Settings

## Backup & Recovery

### Automatic Backups
- Daily backups at 2 AM
- Keeps last 30 backups
- Encrypted backup files
- Backup location: `User Data/backups/`

### Manual Backup/Restore
- Use File menu for manual backups
- Restore from any backup file
- Database migration support

### Recovery Options
1. **User Recovery Code** - Generated per user
2. **Manufacturer Code** - `MANU2024POS!` (universal)
3. **Manual Database Restore** - From backup files

## Deployment

### Building for Distribution

**Windows:**
```bash
npm run package:win
```

**macOS:**
```bash
npm run package:mac
```

**Linux:**
```bash
npm run package:linux
```

### All Platforms:
```bash
npm run package
```

Built applications will be in the `release/` directory.

## Testing

### Running Tests
```bash
npm run test
```

### Test Coverage
- Unit tests for business logic
- Integration tests for database operations
- Service layer testing
- PDF generation testing

## API Documentation

### IPC Communication
The application uses Electron's IPC for communication between main and renderer processes.

### Service Classes
- `PosService` - Point of sale operations
- `CustomerService` - Customer management
- `InventoryService` - Product and stock management
- `ReportService` - Report generation
- `AuthService` - User authentication
- `BackupService` - Data backup and restore

## Customization

### Themes
- Light and dark mode support
- Customizable color schemes
- Responsive design for different screen sizes

### Branding
- Shop logo and information
- Custom receipt headers/footers
- Invoice templates

### Regional Settings
- Currency support
- Tax rate configuration
- Date/time formats
- Number formatting

## Troubleshooting

### Common Issues

**Database Connection Errors:**
- Check SQLite file permissions
- Verify database file isn't corrupted
- Try restoring from backup

**Performance Issues:**
- Clear application cache
- Rebuild database indexes
- Check available disk space

**Print Issues:**
- Verify printer connection
- Check printer drivers
- Test with PDF export first

### Support
For technical support and bug reports, please create an issue in the GitHub repository.

## Contributing

1. Fork the repository
2. Create a feature branch
3. Commit your changes
4. Push to the branch
5. Create a Pull Request

## License

This project is licensed under the MIT License. See the LICENSE file for details.

## Changelog

### Version 1.0.0
- Initial release
- Complete POS functionality
- Customer and inventory management
- Reporting system
- Multi-platform support
- Dark/light theme
- Backup and recovery features