// @vitest-environment jsdom
import {beforeEach,expect,it} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {DashboardPreview} from './DashboardPreview';

beforeEach(()=>{cleanup();localStorage.clear()});

it('keeps TCG sale inventory distinct when switching from apparel',()=>{
  render(<MemoryRouter><DashboardPreview/></MemoryRouter>);
  fireEvent.click(screen.getByRole('button',{name:/Website/}));
  fireEvent.click(screen.getByRole('button',{name:'Apparel products'}));
  expect(screen.getByText('Gallant Peak white heavyweight tee')).toBeTruthy();
  fireEvent.click(screen.getByRole('button',{name:'TCG products for sale'}));
  expect(screen.getByText('30th Celebrations ETB')).toBeTruthy();
  expect(screen.getByText('30th Celebrations UPC — Day')).toBeTruthy();
  expect(screen.queryByText('Gallant Peak white heavyweight tee')).toBeNull();
  expect(JSON.parse(localStorage.getItem('gallant-peak-manual-sale-tcg-v1')||'[]')[0].id).toBe('30th-etb');
  fireEvent.click(screen.getByRole('button',{name:'Apparel products'}));
  expect(screen.getByText('Gallant Peak white heavyweight tee')).toBeTruthy();
  expect(screen.queryByText('30th Celebrations ETB')).toBeNull();
});

it('repairs a wrong-category seed previously copied into TCG device storage',()=>{
  localStorage.setItem('gallant-peak-manual-sale-tcg-v1',JSON.stringify([
    {id:'white-heavyweight-tee',name:'Gallant Peak white heavyweight tee',price:'80',quantity:'',details:'',imageUrl:''},
  ]));
  render(<MemoryRouter><DashboardPreview/></MemoryRouter>);
  fireEvent.click(screen.getByRole('button',{name:/Website/}));
  fireEvent.click(screen.getByRole('button',{name:'TCG products for sale'}));
  expect(screen.getByText('30th Celebrations ETB')).toBeTruthy();
  expect(screen.queryByText('Gallant Peak white heavyweight tee')).toBeNull();
});
