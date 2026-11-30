declare module 'all-the-cities' {
  export interface CityEntry {
    cityId: number;
    name: string;
    country: string;
    adminCode: string;
    population: number;
  }
  const cities: CityEntry[];
  export default cities;
}
