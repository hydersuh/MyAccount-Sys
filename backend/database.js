import sqlite3 from "sqlite3";
import { open } from "sqlite";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

let dbInstance = null;

export async function initializeDatabase() {
  if (dbInstance) return dbInstance;

  const db = await open({
    filename: join(__dirname, "database.sqlite"),
    driver: sqlite3.Database,
  });

  await createTables(db);
  await insertDefaultData(db);

  dbInstance = db;
  return db;
}

async function createTables(db) {
  // Users table
  await db.exec(` 
    CREATE TABLE IF NOT EXISTS Users ( 
      UserID INTEGER PRIMARY KEY AUTOINCREMENT, 
      Username VARCHAR(100) UNIQUE NOT NULL, 
      PasswordHash TEXT NOT NULL, 
      Email VARCHAR(255) UNIQUE NOT NULL, 
      FullName VARCHAR(255) NOT NULL, 
      Role VARCHAR(50) DEFAULT 'user', 
      IsActive BOOLEAN DEFAULT 1, 
      LastLogin TIMESTAMP, 
      CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP, 
      UpdatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP, 
      CreatedBy INTEGER, 
      UpdatedBy INTEGER 
    ) 
  `);

  // Main Groups
  await db.exec(` 
    CREATE TABLE IF NOT EXISTS Main ( 
      PrimID INTEGER PRIMARY KEY AUTOINCREMENT, 
      PrimName VARCHAR(255) NOT NULL, 
      PrimCode VARCHAR(20) UNIQUE, 
      Description TEXT, 
      IsActive BOOLEAN DEFAULT 1, 
      CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP, 
      UpdatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP 
    ) 
  `);

  // Sub Main Groups
  await db.exec(` 
    CREATE TABLE IF NOT EXISTS subMain ( 
      SubPrimID INTEGER PRIMARY KEY AUTOINCREMENT, 
      PrimID INTEGER NOT NULL REFERENCES Main(PrimID) ON DELETE RESTRICT, 
      SubName VARCHAR(255) NOT NULL, 
      SubCode VARCHAR(20), 
      Description TEXT, 
      CreatedBy INTEGER,
      UpdatedBy INTEGER,
      IsActive BOOLEAN DEFAULT 1, 
      CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP, 
      UpdatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP 
    ) 
  `);

  // Groups
  await db.exec(` 
    CREATE TABLE IF NOT EXISTS Groups ( 
      GroupID INTEGER PRIMARY KEY AUTOINCREMENT, 
      SubPrimID INTEGER NOT NULL REFERENCES subMain(SubPrimID) ON DELETE RESTRICT, 
      GroupName VARCHAR(255) NOT NULL, 
      GroupCode VARCHAR(20), 
      Description TEXT,
      CreatedBy INTEGER,
      UpdatedBy INTEGER, 
      NormalSide VARCHAR(2) DEFAULT 'Dr', 
      IsActive BOOLEAN DEFAULT 1, 
      CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP, 
      UpdatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP 
    ) 
  `);

  // SubGroups
  await db.exec(` 
    CREATE TABLE IF NOT EXISTS SubGroups ( 
      SubGroupID INTEGER PRIMARY KEY AUTOINCREMENT, 
      GroupID INTEGER NOT NULL REFERENCES Groups(GroupID) ON DELETE RESTRICT, 
      SubName VARCHAR(255) NOT NULL, 
      SubCode VARCHAR(20), 
      Description TEXT, 
      CreatedBy INTEGER,
      UpdatedBy INTEGER,
      NormalSide VARCHAR(2) DEFAULT 'Dr', 
      IsActive BOOLEAN DEFAULT 1, 
      CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP, 
      UpdatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP 
    ) 
  `);

  // Ledgers
  await db.exec(` 
    -- Ledgers table
CREATE TABLE IF NOT EXISTS Ledgers (
    LedgerID INTEGER PRIMARY KEY AUTOINCREMENT,
    SubGroupID INTEGER NOT NULL,
    LedgerName VARCHAR(100) NOT NULL,
    LedgerCode VARCHAR(50) NOT NULL UNIQUE,
    OpeningBalance DECIMAL(15,2) DEFAULT 0,
    BalanceType VARCHAR(2) DEFAULT 'Dr', -- Dr or Cr
    Address TEXT,
    ContactNo VARCHAR(20),
    Email VARCHAR(100),
    GSTNo VARCHAR(20),
    PANNo VARCHAR(20),
    Description TEXT,
    IsActive BOOLEAN DEFAULT 1,
    CreatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    UpdatedAt DATETIME,
    CreatedBy INTEGER,
    UpdatedBy INTEGER,
    FOREIGN KEY (SubGroupID) REFERENCES SubGroups(SubGroupID),
    FOREIGN KEY (CreatedBy) REFERENCES Users(UserID),
    FOREIGN KEY (UpdatedBy) REFERENCES Users(UserID)
)
  `);

  // Financial Years
  await db.exec(` 
    CREATE TABLE IF NOT EXISTS FinancialYears ( 
      FYID INTEGER PRIMARY KEY AUTOINCREMENT, 
      FYName VARCHAR(100) NOT NULL, 
      StartDate DATE NOT NULL, 
      EndDate DATE NOT NULL, 
      IsActive BOOLEAN DEFAULT 0, 
      IsClosed BOOLEAN DEFAULT 0, 
      ClosingDate DATE, 
      ClosedBy INTEGER, 
      Notes TEXT, 
      CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP, 
      UpdatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP, 
      CONSTRAINT valid_dates CHECK (StartDate < EndDate) 
    ) 
  `);

  // Voucher Types
  await db.exec(` 
    CREATE TABLE IF NOT EXISTS VoucherTypes ( 
      VTypeID INTEGER PRIMARY KEY AUTOINCREMENT, 
      VoucherName VARCHAR(100) NOT NULL, 
      VoucherCode VARCHAR(20) UNIQUE NOT NULL, 
      Prefix VARCHAR(10), 
      StartingNumber INTEGER DEFAULT 1, 
      CurrentNumber INTEGER DEFAULT 1, 
      Suffix VARCHAR(10), 
      IsActive BOOLEAN DEFAULT 1, 
      CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP 
    ) 
  `);

  // Journal Entries
  await db.exec(` 
    CREATE TABLE IF NOT EXISTS JournalEntries ( 
      EntryID INTEGER PRIMARY KEY AUTOINCREMENT, 
      VTypeID INTEGER NOT NULL REFERENCES VoucherTypes(VTypeID), 
      VoucherNo VARCHAR(50) NOT NULL, 
      EntryDate DATE NOT NULL, 
      FYID INTEGER NOT NULL REFERENCES FinancialYears(FYID), 
      Narration TEXT NOT NULL, 
      TotDr DECIMAL(15,2) DEFAULT 0, 
      TotCr DECIMAL(15,2) DEFAULT 0, 
      IsReversed BOOLEAN DEFAULT 0, 
      ReverseOfEntryID INTEGER, 
      IsCancelled BOOLEAN DEFAULT 0, 
      CancelReason TEXT, 
      CancelledAt TIMESTAMP, 
      CancelledBy INTEGER, 
      CreatedBy INTEGER, 
      ApprovedBy INTEGER, 
      ApprovedAt TIMESTAMP, 
      CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP, 
      UpdatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP, 
      UNIQUE(VTypeID, VoucherNo, FYID), 
      CONSTRAINT valid_totals CHECK (TotDr = TotCr) 
    ) 
  `);

  // Entry Details
  await db.exec(` 
    CREATE TABLE IF NOT EXISTS EntryDetails ( 
      DetailID INTEGER PRIMARY KEY AUTOINCREMENT, 
      EntryID INTEGER NOT NULL REFERENCES JournalEntries(EntryID) ON DELETE CASCADE, 
      AcNo INTEGER NOT NULL REFERENCES Ledgers(AcNo), 
      Debit DECIMAL(15,2) DEFAULT 0, 
      Credit DECIMAL(15,2) DEFAULT 0, 
      CurrC VARCHAR(3) DEFAULT 'USD', 
      CRate DECIMAL(10,4) DEFAULT 1, 
      ChequeID INTEGER, 
      Description TEXT, 
      CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP, 
      UpdatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP, 
      CONSTRAINT valid_amount CHECK (Debit >= 0 AND Credit >= 0), 
      CONSTRAINT either_dr_cr CHECK ((Debit > 0 AND Credit = 0) OR (Debit = 0 AND Credit > 0)) 
    ) 
  `);

  // Audit Log
  await db.exec(` 
    CREATE TABLE IF NOT EXISTS AuditLog ( 
      LogID INTEGER PRIMARY KEY AUTOINCREMENT, 
      UserID INTEGER, 
      Action VARCHAR(50) NOT NULL, 
      TableName VARCHAR(100), 
      RecordID INTEGER, 
      OldValue TEXT, 
      NewValue TEXT, 
      IPAddress TEXT, 
      UserAgent TEXT, 
      Timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP 
    ) 
  `);

  // Add to createTables() function - Company Settings table
  await db.exec(`
CREATE TABLE IF NOT EXISTS CompanySettings (
    CompanyID INTEGER PRIMARY KEY AUTOINCREMENT,
    CompanyName VARCHAR(255) NOT NULL,
    LegalName VARCHAR(255),
    RegistrationNumber VARCHAR(100),
    TaxID VARCHAR(100),
    GSTIN VARCHAR(15),
    PAN VARCHAR(10),
    CIN VARCHAR(21),
    AddressLine1 TEXT,
    AddressLine2 TEXT,
    City VARCHAR(100),
    State VARCHAR(100),
    PostalCode VARCHAR(20),
    Country VARCHAR(100) DEFAULT 'India',
    Phone VARCHAR(50),
    Mobile VARCHAR(50),
    Email VARCHAR(255),
    Website VARCHAR(255),
    Logo TEXT,
    Favicon TEXT,
    FinancialYearStart VARCHAR(10) DEFAULT '04-01',
    FinancialYearEnd VARCHAR(10) DEFAULT '03-31',
    CurrencyCode VARCHAR(3) DEFAULT 'INR',
    CurrencySymbol VARCHAR(5) DEFAULT '₹',
    Language VARCHAR(10) DEFAULT 'en',
    Timezone VARCHAR(50) DEFAULT 'Asia/Kolkata',
    DateFormat VARCHAR(20) DEFAULT 'DD/MM/YYYY',
    InvoicePrefix VARCHAR(20) DEFAULT 'INV',
    InvoiceStartingNumber INTEGER DEFAULT 1,
    TermsAndConditions TEXT,
    BankName VARCHAR(255),
    BankAccountNumber VARCHAR(50),
    BankIFSC VARCHAR(20),
    BankBranch VARCHAR(255),
    UPIVPA VARCHAR(100),
    FooterText TEXT,
    IsActive BOOLEAN DEFAULT 1,
    CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UpdatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UpdatedBy INTEGER
)
`);
}

async function insertDefaultData(db) {
  // Insert Main categories
  await db.run(` 
    INSERT OR IGNORE INTO Main (PrimName, PrimCode) VALUES  
      ('Assets', 'M001'), 
      ('Liabilities', 'M002'), 
      ('Equity', 'M003'), 
      ('Income', 'M004'), 
      ('Direct Exps', 'M005'),  
      ('Indirect Exps', 'M006')
  `);

  // Insert Voucher Types
  await db.run(` 
    INSERT OR IGNORE INTO VoucherTypes (VoucherName, VoucherCode, Prefix, StartingNumber, CurrentNumber) VALUES  
      ('Payment', 'PAY', 'PMT', 1, 1), 
      ('Receipt', 'REC', 'RCT', 1, 1), 
      ('Contra', 'CNT', 'CTR', 1, 1), 
      ('Journal', 'JRN', 'JR', 1, 1), 
      ('Sales', 'SAL', 'INV', 1, 1), 
      ('Purchase', 'PUR', 'PO', 1, 1), 
      ('Credit Note', 'CRN', 'CN', 1, 1), 
      ('Debit Note', 'DBN', 'DN', 1, 1) 
  `);

  // Insert default admin user (password: admin123)
  const bcrypt = await import("bcryptjs");
  const hashedPassword = await bcrypt.hash("admin123", 10);

  await db.run(
    `
    INSERT OR IGNORE INTO Users (Username, PasswordHash, Email, FullName, Role) VALUES
      ('admin', ?, 'admin@example.com', 'System Administrator', 'admin')
  `,
    [hashedPassword],
  );
  // Cash Flow Classification Table
  await db.exec(` 
    CREATE TABLE IF NOT EXISTS CashFlowClassification ( 
      ClassificationID INTEGER PRIMARY KEY AUTOINCREMENT, 
      Category VARCHAR(50) NOT NULL, -- 'Operating', 'Investing', 'Financing' 
      SubCategory VARCHAR(100), 
      LedgerPrefixPattern VARCHAR(100), 
      IsActive BOOLEAN DEFAULT 1, 
      CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP 
    ) 
  `);

  // Insert default cash flow classifications
  // await db.exec(`
  //   INSERT OR IGNORE INTO CashFlowClassification (Category, SubCategory, LedgerPrefixPattern) VALUES
  //   ('Operating', 'Receipts from Customers', 'Sales,Revenue,Service'),
  //   ('Operating', 'Payments to Suppliers', 'Purchase,Inventory,Supplier'),
  //   ('Operating', 'Payments to Employees', 'Salary,Wage,Employee'),
  //   ('Operating', 'Other Operating Receipts', 'Rent Income,Commission,Interest Income'),
  //   ('Operating', 'Other Operating Payments', 'Rent,Utilities,Insurance,Marketing'),
  //   ('Investing', 'Purchase of PPE', 'Property,Plant,Equipment,Fixed Asset'),
  //   ('Investing', 'Proceeds from Sale of PPE', 'Sale of Asset'),
  //   ('Investing', 'Purchase of Investments', 'Investment,Securities'),
  //   ('Financing', 'Proceeds from Loans', 'Loan Received,Borrowing'),
  //   ('Financing', 'Repayment of Loans', 'Loan Repayment'),
  //   ('Financing', 'Capital Contributions', 'Capital,Share'),
  //   ('Financing', 'Dividends Paid', 'Dividend')
  // `);

  // IFRS Disclosure Notes Template
  await db.exec(` 
    CREATE TABLE IF NOT EXISTS IFRSDisclosures ( 
      DisclosureID INTEGER PRIMARY KEY AUTOINCREMENT, 
      Standard VARCHAR(20) NOT NULL, -- 'IFRS 18', 'IAS 7', 'IAS 1', etc. 
      Section VARCHAR(100) NOT NULL, 
      DisclosureText TEXT NOT NULL, 
      FYID INTEGER REFERENCES FinancialYears(FYID), 
      CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP 
    ) 
  `);

  console.log("IFRS compliant tables created successfully");
}

// Insert current financial year if not exists
const currentYear = new Date().getFullYear();
// await db.run(
//   `
//     INSERT OR IGNORE INTO FinancialYears (FYName, StartDate, EndDate, IsActive) VALUES
//       (?, ?, ?, 1)
//   `,
//   [
//     `FY ${currentYear}-${currentYear + 1}`,
//     `${currentYear}-04-01`,
//     `${currentYear + 1}-03-31`,
//   ],
// );

export async function getDb() {
  if (!dbInstance) {
    await initializeDatabase();
  }
  return dbInstance;
}
