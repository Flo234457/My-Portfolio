import cherryBlossom from "../assets/cherry-blossom.png";

const petalPositions = [5, 14, 24, 35, 44, 53, 63, 74, 84, 94];

export function BlossomScene() {
    return (
        <div className="blossom-scene relative isolate overflow-hidden" aria-hidden="true">
            <img src={cherryBlossom} alt="" width="1254" height="1254" className="blossom-tree" />
            {petalPositions.map((left, index) => (
                <span
                    key={left}
                    className="falling-petal"
                    style={{
                        left: `${left}%`,
                        animationDelay: `-${index * 2.7}s`,
                        animationDuration: `${14 + (index % 4) * 2}s`,
                    }}
                />
            ))}
        </div>
    );
}
