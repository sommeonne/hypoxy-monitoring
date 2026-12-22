import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { makeMeasurement } from '@/test/fixtures';
import { VitalTiles } from './vital-tiles';

describe('VitalTiles', () => {
  it('shows the newest values and marks critical ones', () => {
    const first = makeMeasurement({ id: 'a', spo2: 97, heartRate: 70 });
    const latest = makeMeasurement({ id: 'b', spo2: 72.4, heartRate: 88 });
    const { container } = render(<VitalTiles latest={latest} first={first} />);

    expect(screen.getByText('72.4')).toBeInTheDocument();
    expect(screen.getByText('−24.6 since start')).toBeInTheDocument();
    expect(screen.getByText('+18 since start')).toBeInTheDocument();
    const critical = container.querySelectorAll('[data-critical]');
    expect(critical).toHaveLength(1);
    expect(critical[0]).toHaveTextContent('Oxygen saturation');
  });

  it('shows dashes and the limits before the first reading', () => {
    render(<VitalTiles latest={null} first={null} />);
    expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(4);
    expect(screen.getByText('Critical below 75')).toBeInTheDocument();
  });
});
