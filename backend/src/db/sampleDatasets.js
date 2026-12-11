import { runTransaction } from './sqliteClient.js';
import { getDatabaseSchema } from './schemaManager.js';

export const SAMPLE_DATASETS = {
  ecommerce: {
    key: 'ecommerce',
    name: 'E-Commerce Retail Analytics',
    description: 'Customers, products, and multi-month order transactions across regions and categories.',
    tables: ['customers', 'products', 'orders'],
    suggestedPrompts: [
      'Show total revenue by product category',
      'Plot monthly revenue trend across 2025',
      'Top 5 customers by total spend',
      'Compare order count and revenue by region',
    ],
    seed(tx) {
      tx.exec(`
        DROP TABLE IF EXISTS orders;
        DROP TABLE IF EXISTS products;
        DROP TABLE IF EXISTS customers;

        CREATE TABLE customers (
          customer_id INTEGER PRIMARY KEY,
          full_name TEXT NOT NULL,
          email TEXT NOT NULL,
          region TEXT NOT NULL,
          segment TEXT NOT NULL,
          signup_date TEXT NOT NULL
        );

        CREATE TABLE products (
          product_id INTEGER PRIMARY KEY,
          product_name TEXT NOT NULL,
          category TEXT NOT NULL,
          unit_price REAL NOT NULL,
          cost_price REAL NOT NULL
        );

        CREATE TABLE orders (
          order_id INTEGER PRIMARY KEY,
          customer_id INTEGER NOT NULL,
          product_id INTEGER NOT NULL,
          order_date TEXT NOT NULL,
          order_month TEXT NOT NULL,
          quantity INTEGER NOT NULL,
          total_amount REAL NOT NULL,
          status TEXT NOT NULL,
          FOREIGN KEY (customer_id) REFERENCES customers(customer_id),
          FOREIGN KEY (product_id) REFERENCES products(product_id)
        );
      `);

      const customers = [
        [1, 'Elena Vance', 'elena.vance@example.com', 'North America', 'Enterprise', '2024-02-14'],
        [2, 'Marcus Chen', 'marcus.chen@example.com', 'Asia Pacific', 'Mid-Market', '2024-03-22'],
        [3, 'Sofia Lindqvist', 'sofia.l@example.com', 'Europe', 'Enterprise', '2024-04-08'],
        [4, 'Liam OConnor', 'liam.oc@example.com', 'Europe', 'Consumer', '2024-06-19'],
        [5, 'Amara Patel', 'amara.p@example.com', 'North America', 'Mid-Market', '2024-07-11'],
        [6, 'Kenji Takahashi', 'kenji.t@example.com', 'Asia Pacific', 'Enterprise', '2024-08-03'],
        [7, 'Camila Torres', 'camila.t@example.com', 'Latin America', 'Mid-Market', '2024-09-25'],
        [8, 'Noah Brooks', 'noah.b@example.com', 'North America', 'Consumer', '2024-11-10'],
        [9, 'Chloe Dubois', 'chloe.d@example.com', 'Europe', 'Mid-Market', '2025-01-05'],
        [10, 'Daniel Kim', 'daniel.k@example.com', 'Asia Pacific', 'Consumer', '2025-02-18'],
      ];

      for (const c of customers) {
        tx.run(
          'INSERT INTO customers (customer_id, full_name, email, region, segment, signup_date) VALUES (?, ?, ?, ?, ?, ?)',
          c
        );
      }

      const products = [
        [101, 'Pro Studio Monitor 27"', 'Electronics', 499.0, 290.0],
        [102, 'Ergonomic Mesh Chair', 'Furniture', 389.0, 210.0],
        [103, 'Mechanical Tactile Keyboard', 'Accessories', 149.0, 62.0],
        [104, 'USB-C Thunderbolt Dock', 'Electronics', 229.0, 115.0],
        [105, 'Standing Desk Frame', 'Furniture', 540.0, 310.0],
        [106, 'Noise-Canceling Headset', 'Audio', 279.0, 130.0],
        [107, '4K Streaming Webcam', 'Electronics', 169.0, 78.0],
        [108, 'Acoustic Desk Mat', 'Accessories', 45.0, 14.0],
      ];

      for (const p of products) {
        tx.run(
          'INSERT INTO products (product_id, product_name, category, unit_price, cost_price) VALUES (?, ?, ?, ?, ?)',
          p
        );
      }

      const orders = [
        [1001, 1, 101, '2025-01-08', '2025-01', 4, 1996.0, 'Completed'],
        [1002, 2, 103, '2025-01-15', '2025-01', 6, 894.0, 'Completed'],
        [1003, 3, 105, '2025-01-22', '2025-01', 2, 1080.0, 'Completed'],
        [1004, 4, 106, '2025-02-04', '2025-02', 2, 558.0, 'Completed'],
        [1005, 5, 102, '2025-02-11', '2025-02', 5, 1945.0, 'Completed'],
        [1006, 6, 104, '2025-02-19', '2025-02', 8, 1832.0, 'Completed'],
        [1007, 1, 105, '2025-03-03', '2025-03', 3, 1620.0, 'Completed'],
        [1008, 7, 107, '2025-03-14', '2025-03', 4, 676.0, 'Completed'],
        [1009, 8, 108, '2025-03-27', '2025-03', 10, 450.0, 'Completed'],
        [1010, 3, 101, '2025-04-06', '2025-04', 5, 2495.0, 'Completed'],
        [1011, 9, 102, '2025-04-18', '2025-04', 3, 1167.0, 'Completed'],
        [1012, 2, 106, '2025-04-25', '2025-04', 4, 1116.0, 'Shipped'],
        [1013, 6, 101, '2025-05-05', '2025-05', 6, 2994.0, 'Completed'],
        [1014, 5, 104, '2025-05-14', '2025-05', 5, 1145.0, 'Completed'],
        [1015, 10, 103, '2025-05-23', '2025-05', 7, 1043.0, 'Completed'],
        [1016, 1, 106, '2025-06-02', '2025-06', 6, 1674.0, 'Completed'],
        [1017, 7, 105, '2025-06-15', '2025-06', 4, 2160.0, 'Completed'],
        [1018, 9, 104, '2025-06-24', '2025-06', 5, 1145.0, 'Completed'],
        [1019, 3, 102, '2025-07-07', '2025-07', 6, 2334.0, 'Completed'],
        [1020, 6, 105, '2025-07-19', '2025-07', 5, 2700.0, 'Completed'],
        [1021, 4, 107, '2025-07-28', '2025-07', 3, 507.0, 'Returned'],
        [1022, 5, 101, '2025-08-09', '2025-08', 7, 3493.0, 'Completed'],
        [1023, 2, 102, '2025-08-21', '2025-08', 4, 1556.0, 'Completed'],
        [1024, 8, 103, '2025-08-29', '2025-08', 5, 745.0, 'Completed'],
      ];

      for (const o of orders) {
        tx.run(
          'INSERT INTO orders (order_id, customer_id, product_id, order_date, order_month, quantity, total_amount, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          o
        );
      }
    },
  },

  saas: {
    key: 'saas',
    name: 'SaaS Growth & MRR Metrics',
    description: 'B2B SaaS subscription accounts, monthly recurring revenue, churn, and active seats.',
    tables: ['saas_accounts', 'monthly_mrr'],
    suggestedPrompts: [
      'Show monthly MRR and churned MRR trend over time',
      'Compare total ARR by subscription plan tier',
      'Top 5 accounts by monthly recurring revenue',
      'Average NPS score by industry',
    ],
    seed(tx) {
      tx.exec(`
        DROP TABLE IF EXISTS monthly_mrr;
        DROP TABLE IF EXISTS saas_accounts;

        CREATE TABLE saas_accounts (
          account_id INTEGER PRIMARY KEY,
          company_name TEXT NOT NULL,
          plan_tier TEXT NOT NULL,
          industry TEXT NOT NULL,
          seats INTEGER NOT NULL,
          mrr REAL NOT NULL,
          nps_score INTEGER NOT NULL,
          status TEXT NOT NULL
        );

        CREATE TABLE monthly_mrr (
          month TEXT PRIMARY KEY,
          new_mrr REAL NOT NULL,
          expansion_mrr REAL NOT NULL,
          churned_mrr REAL NOT NULL,
          total_mrr REAL NOT NULL,
          active_customers INTEGER NOT NULL
        );
      `);

      const accounts = [
        [1, 'Acme Cloud Labs', 'Enterprise', 'FinTech', 120, 4800, 68, 'Active'],
        [2, 'Nimbus Robotics', 'Enterprise', 'Manufacturing', 95, 3900, 72, 'Active'],
        [3, 'PulseHealth AI', 'Growth', 'Healthcare', 45, 1575, 54, 'Active'],
        [4, 'Veloce Logistics', 'Growth', 'Supply Chain', 60, 2100, 61, 'Active'],
        [5, 'BrightPath Edu', 'Starter', 'EdTech', 15, 375, 45, 'Active'],
        [6, 'Quantix Analytics', 'Enterprise', 'FinTech', 150, 6000, 81, 'Active'],
        [7, 'Solstice Retail', 'Growth', 'E-Commerce', 38, 1330, 50, 'Churned'],
        [8, 'Kestrel Bio', 'Enterprise', 'Healthcare', 85, 3400, 77, 'Active'],
        [9, 'Orbit Media', 'Starter', 'Media', 20, 500, 42, 'Active'],
        [10, 'Ironclad Cyber', 'Growth', 'Security', 52, 1820, 66, 'Active'],
      ];

      for (const a of accounts) {
        tx.run(
          'INSERT INTO saas_accounts (account_id, company_name, plan_tier, industry, seats, mrr, nps_score, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          a
        );
      }

      const mrrRows = [
        ['2025-01', 3200, 1100, 650, 18400, 38],
        ['2025-02', 3600, 1250, 520, 22730, 42],
        ['2025-03', 4100, 1500, 780, 27550, 47],
        ['2025-04', 3900, 1800, 600, 32650, 51],
        ['2025-05', 4700, 2100, 850, 38600, 56],
        ['2025-06', 5200, 2400, 710, 45490, 61],
        ['2025-07', 5800, 2650, 900, 53040, 67],
        ['2025-08', 6300, 2900, 680, 61560, 73],
      ];

      for (const m of mrrRows) {
        tx.run(
          'INSERT INTO monthly_mrr (month, new_mrr, expansion_mrr, churned_mrr, total_mrr, active_customers) VALUES (?, ?, ?, ?, ?, ?)',
          m
        );
      }
    },
  },

  workforce: {
    key: 'workforce',
    name: 'Global Workforce & Compensation',
    description: 'Department budgets, employee salaries, tenure, and performance ratings across global hubs.',
    tables: ['departments', 'employees'],
    suggestedPrompts: [
      'Average salary by department',
      'Employee headcount by office location',
      'Compare performance rating vs salary by role level',
      'Department budget vs actual total salary spend',
    ],
    seed(tx) {
      tx.exec(`
        DROP TABLE IF EXISTS employees;
        DROP TABLE IF EXISTS departments;

        CREATE TABLE departments (
          dept_id INTEGER PRIMARY KEY,
          dept_name TEXT NOT NULL,
          annual_budget REAL NOT NULL,
          vp_lead TEXT NOT NULL
        );

        CREATE TABLE employees (
          emp_id INTEGER PRIMARY KEY,
          full_name TEXT NOT NULL,
          dept_id INTEGER NOT NULL,
          role_level TEXT NOT NULL,
          location TEXT NOT NULL,
          salary REAL NOT NULL,
          years_tenure REAL NOT NULL,
          performance_score REAL NOT NULL,
          FOREIGN KEY (dept_id) REFERENCES departments(dept_id)
        );
      `);

      const depts = [
        [1, 'Engineering', 1800000, 'Priya Nair'],
        [2, 'Product & Design', 750000, 'Julian Mercer'],
        [3, 'Data Science', 920000, 'Hannah Cho'],
        [4, 'Revenue & Sales', 1100000, 'Carlos Mendez'],
        [5, 'People & Ops', 480000, 'Clara Novak'],
      ];

      for (const d of depts) {
        tx.run('INSERT INTO departments (dept_id, dept_name, annual_budget, vp_lead) VALUES (?, ?, ?, ?)', d);
      }

      const employees = [
        [1, 'Alex Rivera', 1, 'Senior', 'San Francisco', 175000, 4.2, 4.7],
        [2, 'Mei Lin', 1, 'Staff', 'San Francisco', 215000, 5.8, 4.9],
        [3, 'Jonas Weber', 1, 'Mid', 'Berlin', 118000, 2.5, 4.3],
        [4, 'Sana Al-Mansoor', 1, 'Senior', 'London', 152000, 3.9, 4.6],
        [5, 'Ethan Cole', 2, 'Senior', 'New York', 158000, 3.4, 4.5],
        [6, 'Nadia Kouri', 2, 'Mid', 'London', 112000, 2.1, 4.2],
        [7, 'Lucas Meyer', 3, 'Staff', 'Berlin', 188000, 4.9, 4.8],
        [8, 'Ananya Rao', 3, 'Senior', 'Toronto', 164000, 3.6, 4.7],
        [9, 'David Park', 3, 'Junior', 'Toronto', 104000, 1.2, 4.1],
        [10, 'Olivia Bennett', 4, 'Director', 'New York', 195000, 6.1, 4.6],
        [11, 'Mateo Silva', 4, 'Mid', 'New York', 122000, 2.3, 4.4],
        [12, 'Freya Lind', 4, 'Senior', 'London', 148000, 4.0, 4.5],
        [13, 'Samuel Boateng', 5, 'Senior', 'San Francisco', 136000, 4.5, 4.6],
        [14, 'Yuki Sato', 5, 'Mid', 'Tokyo', 98000, 2.8, 4.4],
      ];

      for (const e of employees) {
        tx.run(
          'INSERT INTO employees (emp_id, full_name, dept_id, role_level, location, salary, years_tenure, performance_score) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          e
        );
      }
    },
  },
};

/**
 * Loads a sample dataset by key into SQLite inside a transaction.
 * @param {string} datasetKey
 */
export function loadSampleDataset(datasetKey) {
  const dataset = SAMPLE_DATASETS[datasetKey];
  if (!dataset) {
    const err = new Error(`Unknown sample dataset: "${datasetKey}".`);
    err.statusCode = 404;
    throw err;
  }

  runTransaction((tx) => {
    dataset.seed(tx);
  });

  return {
    key: dataset.key,
    name: dataset.name,
    description: dataset.description,
    tables: dataset.tables,
    suggestedPrompts: dataset.suggestedPrompts,
  };
}

/**
 * Seeds the default E-Commerce dataset on first boot when the database has no user tables.
 */
export function seedDefaultDatasetIfEmpty() {
  const existingTables = getDatabaseSchema();
  if (existingTables.length === 0) {
    loadSampleDataset('ecommerce');
  }
}

/**
 * Lists metadata for all available sample datasets.
 */
export function listSampleDatasets() {
  return Object.values(SAMPLE_DATASETS).map(({ key, name, description, tables, suggestedPrompts }) => ({
    key,
    name,
    description,
    tables,
    suggestedPrompts,
  }));
}
