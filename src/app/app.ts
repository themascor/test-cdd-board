import { ChangeDetectionStrategy, Component } from '@angular/core';

import { ShellComponent } from './core/shell/components/shell/shell.component';

@Component({
  selector: 'app-root',
  imports: [ShellComponent],
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {}
