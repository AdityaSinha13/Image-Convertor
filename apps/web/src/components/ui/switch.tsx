import { Switch as S } from 'radix-ui';

export function Switch({ id, checked, onChange }: { id: string; checked: boolean; onChange(value: boolean): void }) {
  return (
    <S.Root
      id={id}
      checked={checked}
      onCheckedChange={onChange}
      className="relative h-6 w-10 shrink-0 rounded-full bg-input transition-colors data-[state=checked]:bg-primary"
    >
      <S.Thumb className="block size-[18px] translate-x-[3px] rounded-full bg-white transition-transform data-[state=checked]:translate-x-[19px]" />
    </S.Root>
  );
}
