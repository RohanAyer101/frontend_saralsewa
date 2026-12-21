import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import TrackingResult, { StatusTimeline } from '../../src/features/bookings/TrackingResult.jsx';

const baseBooking = {
  bookingCode: 'BK-C3D4E5F6',
  status: 'IN_PROGRESS',
  service: { name: 'Tap & Pipe Leakage Repair', categoryName: 'Plumbing Services', categoryIcon: 'plumbing' },
  scheduledDate: '2026-12-22',
  scheduledTime: '09:00',
  city: 'Kathmandu',
  isEmergency: false,
  totalPrice: 650,
  provider: { fullName: 'Ram Shrestha', isVerified: true },
  statusHistory: [
    { toStatus: 'CONFIRMED', createdAt: '2026-12-20T10:00:00.000Z' },
    { toStatus: 'ON_THE_WAY', createdAt: '2026-12-21T10:00:00.000Z' }
  ]
};

describe('TrackingResult', () => {
  it('renders the safe public tracking summary without private fields', () => {
    render(<TrackingResult booking={baseBooking} />);
    expect(screen.getByText('BK-C3D4E5F6')).toBeInTheDocument();
    expect(screen.getByText(/Tap & Pipe Leakage Repair/)).toBeInTheDocument();
    expect(screen.getByText('Ram Shrestha ✓ CTEVT Verified')).toBeInTheDocument();
    expect(screen.getByText(/NPR 650 • Cash/)).toBeInTheDocument();
    expect(screen.getByText(/public tracking never shows your address/i)).toBeInTheDocument();
  });

  it('marks completed timeline steps for an in-progress booking', () => {
    render(<StatusTimeline status="IN_PROGRESS" />);
    const steps = screen.getAllByRole('listitem');
    expect(steps).toHaveLength(4);
    expect(steps[0]).toHaveClass('done');
    expect(steps[1]).toHaveClass('done');
    expect(steps[2]).toHaveClass('done');
    expect(steps[3]).not.toHaveClass('done');
  });

  it('shows a cancellation notice for cancelled bookings', () => {
    render(<StatusTimeline status="CANCELLED" />);
    expect(screen.getByText(/this booking was cancelled/i)).toBeInTheDocument();
    expect(screen.queryByRole('listitem')).not.toBeInTheDocument();
  });
});
