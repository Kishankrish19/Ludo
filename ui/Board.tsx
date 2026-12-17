export { Board } from "./Surface";
function Face({ value, spin }: { value: number; spin: boolean }) {
  return (
    <span className={"die " + (spin ? "spin" : "")} aria-label={"Die " + value}>
      {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
        <i
          key={i}
          style={{
            opacity: (
              [
                [],
                [4],
                [0, 8],
                [0, 4, 8],
                [0, 2, 6, 8],
                [0, 2, 4, 6, 8],
                [0, 2, 3, 5, 6, 8],
              ][value] || []
            ).includes(i)
              ? 1
              : 0,
          }}
        />
      ))}
    </span>
  );
}

export function Die({ value, spin }: { value: number; spin: boolean }) {
  return (
    <span className="diceSpace" aria-label={"Die " + value}>
      <span className={"solidDie " + (spin ? "toss" : "")} aria-hidden="true">
        {[
          [1, 3, 2, 6, 5, 4],
          [2, 3, 6, 5, 1, 4],
          [3, 6, 2, 4, 5, 1],
          [4, 1, 2, 3, 5, 6],
          [5, 3, 1, 2, 6, 4],
          [6, 4, 2, 1, 5, 3],
        ][value - 1].map((v, i) => (
          <span key={i} className={"plane side" + i}>
            <Face value={v} spin={false} />
          </span>
        ))}
      </span>
    </span>
  );
}
