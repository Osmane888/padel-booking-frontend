export interface Club {
  id: number;
  code: string;
  name: string;
  location: string;
  type: 'indoor' | 'outdoor';
  price: number;
  courts: number;
}
