import { PAGE } from "../world";

/* The webpage you were reading. It dissolves into the field when you step off it. */
export function StartPage() {
  return (
    <section id="page" aria-label="The webpage you were reading">
      <div className="bar">
        <i aria-hidden="true">&#8592;&#8594;</i>
        <span>squareandstreet.example/what-cambridgeport-used-to-make</span>
      </div>
      <div id="reader">
        <article className="col">
          <div className="mast">Square &amp; Street</div>
          <h1>{PAGE.title}</h1>
          <p className="by">{PAGE.by}</p>
          <div>{PAGE.body.map((t, i) => <p className="b" key={i}>{t}</p>)}</div>
          <p className="hint">
            Press <kbd>E</kbd>, or swipe sideways with two fingers, to step off the page and walk around what it touches.
          </p>
        </article>
      </div>
    </section>
  );
}
