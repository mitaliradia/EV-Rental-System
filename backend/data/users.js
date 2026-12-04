// Sample users. In a real application, passwords would never be stored in plain text like this.
// But for a seeder, this is fine because our User model will hash them upon saving.
const users = [
  {
    name: 'Super Admin',
    email: 'sadmin@gmail.com',
    phone: '9000000001',
    password: '123456',
    role: 'super-admin',
  },
  {
    name: 'Master 1',
    email: 'master1@gmail.com',
    phone: '9000000002',
    password: '123456',
    role: 'station-master',
  },
  {
    name: 'User 1',
    email: 'user1@gmail.com',
    phone: '9000000003',
    password: '123456',
    role: 'user',
  },
  {
    name: 'User 2',
    email: 'user2@gmail.com',
    phone: '9000000004',
    password: '123456',
    role: 'user',
  },
  {
    name: 'User 3',
    email: 'user3@gmail.com',
    phone: '9000000005',
    password: '123456',
    role: 'user',
  },
  {
    name: 'User 4',
    email: 'user4@gmail.com',
    phone: '9000000006',
    password: '123456',
    role: 'user',
  },
  {
    name: 'User 5',
    email: 'user5@gmail.com',
    phone: '9000000007',
    password: '123456',
    role: 'user',
  },
  {
    name: 'User 6',
    email: 'user6@gmail.com',
    phone: '9000000008',
    password: '123456',
    role: 'user',
  },
  {
    name: 'User 7',
    email: 'user7@gmail.com',
    phone: '9000000009',
    password: '123456',
    role: 'user',
  },
  {
    name: 'Master 2',
    email: 'master2@gmail.com',
    phone: '9000000010',
    password: '123456',
    role: 'station-master',
  }
];

export default users;