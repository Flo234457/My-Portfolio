import cherryBlossom from "../assets/cherry-blossom.png";

const petalPositions = [3, 5, 10, 14, 19, 24, 30, 35, 40, 44, 49, 53, 59, 63, 68, 74, 79, 84, 89, 94];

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
