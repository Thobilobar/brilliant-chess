#!/usr/bin/env python3
"""Convert Maia (lc0 .pb.gz) weights to Brilliant Chess's compact .bin format.

SPDX-License-Identifier: GPL-3.0-or-later
Maia weights (c) the Maia Chess authors (CSSLab, University of Toronto), GPL-3.0.
Modification made here: batch-norm folded into the convolutions, and
convolution weights quantised to signed 8-bit with one scale per output channel.

Needs: pip install grpcio-tools numpy ; net.proto from LeelaChessZero/lc0
Usage: convert_maia.py <net_pb2 dir> <maia-XXXX.pb.gz> <out.bin>
"""
import gzip, struct, sys
import numpy as np
sys.path.insert(0, sys.argv[1])
import net_pb2

def layer(l):
    raw = np.frombuffer(l.params, dtype=np.uint16).astype(np.float64)
    return l.min_val + (l.max_val - l.min_val) * raw / 65535.0

def fold(c, cin, k):
    w = layer(c.weights); cout = w.size // (cin * k * k)
    w = w.reshape(cout, cin, k, k)
    b = layer(c.biases) if c.biases.params else np.zeros(cout)
    if c.bn_means.params:
        inv = 1 / np.sqrt(layer(c.bn_stddivs) + 1e-5)
        g = layer(c.bn_gammas) if c.bn_gammas.params else np.ones(cout)
        be = layer(c.bn_betas) if c.bn_betas.params else np.zeros(cout)
        s = inv * g
        w = w * s[:, None, None, None]
        b = (b - layer(c.bn_means)) * s + be
    return w, b

out = bytearray()
def put_conv(w, b):
    cout, cin, k, _ = w.shape
    scale = np.abs(w).reshape(cout, -1).max(1) / 127 + 1e-12
    q = np.clip(np.round(w / scale[:, None, None, None]), -127, 127).astype(np.int8)
    out.extend(struct.pack('<III', cout, cin, k))
    out.extend(scale.astype('<f4').tobytes()); out.extend(b.astype('<f4').tobytes())
    # order: kernel tap, input channel, output channel  (inner loop runs over outputs)
    out.extend(q.reshape(cout, cin, k * k).transpose(2, 1, 0).tobytes())
    while len(out) % 4: out.append(0)
def put_vec(v): 
    out.extend(struct.pack('<I', v.size)); out.extend(v.astype('<f4').tobytes())

net = net_pb2.Net(); net.ParseFromString(gzip.open(sys.argv[2]).read())
W = net.weights
print(net.format.network_format)
w, b = fold(W.input, 112, 3); ch = w.shape[0]
out.extend(b'CBN1'); out.extend(struct.pack('<II', ch, len(W.residual)))
put_conv(w, b)
for r in W.residual:
    put_conv(*fold(r.conv1, ch, 3)); put_conv(*fold(r.conv2, ch, 3))
    for l in (r.se.w1, r.se.b1, r.se.w2, r.se.b2): put_vec(layer(l))
put_conv(*fold(W.policy1, ch, 3)); put_conv(*fold(W.policy, ch, 3))
open(sys.argv[3], 'wb').write(out); print(sys.argv[3], len(out), 'filters', ch, 'blocks', len(W.residual))
