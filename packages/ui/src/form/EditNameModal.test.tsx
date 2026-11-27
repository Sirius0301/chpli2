import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { EditNameModal } from './EditNameModal';

const props = {
  title: 'Edit tag',
  description: 'Renames everywhere',
  initialValue: 'work',
  nameLabel: 'Name',
  maxLength: 32,
  closeLabel: 'Close',
  saveLabel: 'Save',
  deleteLabel: 'Delete',
  deleteConfirmLabel: 'Confirm delete?',
  emptyError: 'Name required',
  saveError: 'Save failed',
  deleteError: 'Delete failed',
  onClose: vi.fn(),
};

describe('EditNameModal', () => {
  it('saves the trimmed name', async () => {
    const onSave = vi.fn(async () => {});
    render(<EditNameModal {...props} onSave={onSave} onDelete={async () => {}} />);
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: ' job ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(onSave).toHaveBeenCalledWith('job'));
    expect(props.onClose).toHaveBeenCalled();
  });

  it('requires a name and confirms delete before calling onDelete', async () => {
    const onDelete = vi.fn(async () => {});
    render(<EditNameModal {...props} onSave={async () => {}} onDelete={onDelete} />);
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: ' ' } });
    expect((screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(onDelete).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm delete?' }));
    await waitFor(() => expect(onDelete).toHaveBeenCalled());
  });
});
