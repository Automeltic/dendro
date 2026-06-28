import { greet } from './greet';
import { format } from './format';

export function main(): void {
  console.log(format(greet('World')));
}
