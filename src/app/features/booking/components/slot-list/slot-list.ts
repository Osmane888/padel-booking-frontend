import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';

export type SlotItem = { time: string; isAvailable: boolean };

@Component({
  selector: 'app-slot-list',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './slot-list.html',
})
export class SlotList {
  @Input() slots: SlotItem[] = [];
  @Input() selectedTime: string | null = null;

  @Output() slotSelect = new EventEmitter<SlotItem>();

  pick(slot: SlotItem) {
    if (!slot.isAvailable) return;
    this.slotSelect.emit(slot);
  }
}
