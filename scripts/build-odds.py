"""Build the league forecast from the 2026 Cup baseline results.json.
Run python3 scripts/build-odds.py path/to/results.json with NumPy installed.
Only aggregate parameters are embedded, never an entrant's recommended card.
"""
import base64
import json
from pathlib import Path
from statistics import NormalDist
import sys
import numpy as np

root = Path(__file__).resolve().parents[1]
source = json.loads(Path(sys.argv[1]).read_text())
assert (source['N'], source['weight'], source['sd']) == (1_000_000, .70, 15.2)
games = source['matchups']
pairs = {(m['a'], m['b']): m for m in games}
assert len(pairs) == len(games) == 103
play = [7, 8, 9, 10, 34, 39, 40, 41, 46, 47, 48]
fixed = [i for i in range(2, 49) if i not in play]
teams = ['Indiana', 'BYU', 'Iowa', 'Tennessee', 'Boise State', 'Texas',
         'Texas Tech', 'Miami', 'Utah', 'Notre Dame', 'Georgia', 'Wake Forest']
bracket = [(0, 1), (2, 3), (4, 5), (6, 7), (8, 12+3), (9, 12+1),
           (10, 12), (11, 12+2), (12+7, 12+6), (12+5, 12+4), (12+8, 12+9)]
# The original MC shared one N(0,2.5^2) form draw per team across rounds.
# Carry that latent density up each subtree, integrating using Gauss-Hermite.
# Even very rare branches retain support when conditioning on official upsets.
cdf = np.vectorize(NormalDist().cdf)
z, prior = np.polynomial.hermite_e.hermegauss(12)
z *= 2.5
prior /= prior.sum()
density = [{0: (k, prior)} for k in range(12)]
params = {}
for bit, (left, right) in enumerate(bracket):
    paths = {}
    for l, (a, la) in density[left].items():
        for r, (b, rb) in density[right].items():
            if (a, b) not in params:
                m = pairs[teams[a], teams[b]]
                assert m['id'] == play[bit]
                total = m['total']
                sigma = 15.2 * np.clip((total/52)**.5, .88, 1.12)
                noise = (sigma**2 - 2*2.5**2)**.5
                mu = m['margin'] + z[:, None] - z
                params[a, b] = (cdf(mu/noise), mu, noise, total)
            win = params[a, b][0]
            paths[l | r] = (a, la * (win @ rb))
            paths[l | r | (1 << bit)] = (b, rb * ((1-win).T @ la))
    density.append(paths)
    assert abs(sum(v.sum() for k, v in paths.values())-1) < 1e-10
weights = [round(density[-1][i][1].sum()*10**9) for i in range(2048)]
assert min(weights) > 0
for k, name in enumerate(teams):
    chance = sum(p.sum() for a, p in paths.values() if a == k)
    assert abs(chance-source['winCounts']['48'][name]/source['N']) < .002

# Championship total proxy in the original model is round(max(T,ceil(abs(D)))).
# Integrate T and D for each finalist pairing and winner, pooling over their
# previous paths. Store 256 equally spaced quantiles per matchup and winner.
def finalists(node):
    return {k: sum(p for a, p in node.values() if a == k)
            for k in set(a for a, p in node.values())}

finals = {}
for a, la in finalists(density[-3]).items():
    for b, rb in finalists(density[-2]).items():
        win, mu, noise, total = params[a, b]
        joint = np.outer(la, rb)
        t = np.arange(181)
        raw = cdf((t + .5 - total)/(15.5*(total/52)**.5))
        for side, sign in enumerate([1, -1]):
            p = win if not side else 1-win
            bounded = p[None, :, :] - cdf((sign*mu-t[:, None, None])/noise)
            dist = raw * (bounded*joint).sum(axis=(1, 2))/(p*joint).sum()
            assert np.min(np.diff(dist)) > -1e-12 and dist[-1] > .99999
            samples = np.searchsorted(dist, (np.arange(256)+.5)/256)
            finals[2*(a*12+b)+side] = base64.b64encode(samples.astype('uint8')).decode()
assert len(finals) == 72
obj = dict(version='cup-20261212-v1', teams=teams, fixed=fixed,
           p=[next(m['aWins'] for m in games if m['id']==i) for i in fixed],
           weights=weights, finals=finals)
model = json.dumps(obj, separators=(',', ':'))
print('Paths', len(weights), 'weight range', min(weights), max(weights), 'bytes', len(model))
for file, start, end in [('docs/odds.js', 'const cupModel=', ';\n// end model'),
                         ('supabase/setup.sql', 'select $model$', '$model$::jsonb')]:
    f = root/file
    s = f.read_text()
    assert s.count(start) == s.count(end) == 1
    f.write_text(s.split(start)[0] + start + model + end + s.split(end)[1])
